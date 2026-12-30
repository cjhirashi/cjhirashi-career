"""Spec 015: plan de búsqueda con avance calculado. Lo que toca datos necesita Postgres desechable."""
import importlib.util
import os
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import pytest
from alembic.config import Config
from alembic.script import ScriptDirectory
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app import app
from database import Base, get_db
from models.search_plan import SearchPlan
from models.target_company import TargetCompany
from models.user import User
from models.vacancy import Vacancy
from services import search_calendar as calendar
from services.auth_service import AuthService
from services.id_generator import TABLE_PREFIXES
from services.message_state import application_message_kind, contact_message_state

_API = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(_API / "scripts"))
import reconcile_search_plan as reconcile_script  # noqa: E402

needs_postgres = pytest.mark.skipif(
    not os.environ.get("TEST_DATABASE_URL"), reason="necesita Postgres desechable (TEST_DATABASE_URL)"
)

TODAY = calendar.today()
MONDAY = calendar.monday_of(TODAY)


@pytest.mark.requisito("RF-001")
def test_migration_is_the_single_head_and_refuses_to_downgrade():
    config = Config()
    config.set_main_option("script_location", str(_API / "alembic"))
    script = ScriptDirectory.from_config(config)
    assert script.get_heads() == ["a1c5e7f9b2d4"]
    migration = script.get_revision("a1c5e7f9b2d4").module
    assert migration.down_revision == "fa0c1d2e3f40"
    with pytest.raises(NotImplementedError):
        migration.downgrade()


@pytest.mark.requisito("RF-001")
def test_migration_creates_the_same_columns_as_the_models():
    spec = importlib.util.spec_from_file_location("_mig", _API / "alembic/versions/a1c5e7f9b2d4_job_search_plan.py")
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)
    common = {"id", "user_id", "created_at", "updated_at"}
    for table, (prefix, items, _) in migration._new_tables().items():
        assert TABLE_PREFIXES[table] == prefix
        declared = {i.name for i in items if hasattr(i, "type")}
        assert declared | common == {c.name for c in Base.metadata.tables[table].columns}, table
    for table, (columns, _) in migration._new_columns().items():
        assert {c.name for c in columns} <= {c.name for c in Base.metadata.tables[table].columns}, table


@pytest.mark.requisito("RF-005")
@pytest.mark.parametrize("status,state", [
    ("sent", "sent"), ("replied", "sent"), ("✅ Solicitud enviada el 2026-08-06", "sent"),
    ("Borrador listo, pendiente aprobación", "draft"), ("⏸ Pendiente. Límite de notas", "draft"),
    ("pendiente", None), ("✅ Conectados", None), (None, None),
])
def test_contact_message_state_is_only_deduced_when_clear(status, state):
    assert contact_message_state(status) == state


@pytest.mark.requisito("RF-009")
def test_application_message_kind():
    assert application_message_kind("enviada_sin_respuesta") == ("submission", "out")
    assert application_message_kind("respuesta_recibida") == ("human_reply", "in")
    assert application_message_kind("vencida_no_tomada") == (None, None)


@pytest.mark.requisito("RF-003")
def test_weeks_cut_at_midnight_in_mexico_city():
    # 05:59 UTC del lunes sigue siendo domingo en CDMX (UTC-6).
    assert calendar.local_date(datetime(2026, 12, 28, 5, 59, tzinfo=timezone.utc)) == date(2026, 12, 27)
    assert calendar.local_date(datetime(2026, 12, 28, 6, 0, tzinfo=timezone.utc)) == date(2026, 12, 28)
    assert calendar.weeks_between(date(2026, 12, 29), date(2027, 1, 4)) == [date(2026, 12, 28), date(2027, 1, 4)]


@pytest.fixture
async def env():
    engine = create_async_engine(os.environ["TEST_DATABASE_URL"])
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
        for prefix in TABLE_PREFIXES.values():
            await conn.execute(text(f"CREATE SEQUENCE IF NOT EXISTS {prefix}_id_seq START 1"))
    maker = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    async with maker() as s:
        s.add_all([
            User(id="usr-1", username="owner", email="o@x.com", password_hash="x", is_active=True),
            User(id="usr-2", username="other", email="p@x.com", password_hash="x", is_active=True),
        ])
        await s.commit()

    async def override_get_db():
        async with maker() as session:
            try:
                yield session
                await session.commit()
            except Exception:
                await session.rollback()
                raise

    app.dependency_overrides[get_db] = override_get_db
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        yield Api(client, "usr-1"), Api(client, "usr-2"), maker
    app.dependency_overrides.pop(get_db, None)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await engine.dispose()


class Api:
    def __init__(self, client, user_id):
        token, _ = AuthService.create_access_token(data={"sub": user_id})
        self.client, self.headers = client, {"Authorization": f"Bearer {token}"}

    async def call(self, method, path, expected, **kw):
        response = await self.client.request(method, f"/career/{path}", headers=self.headers, **kw)
        assert response.status_code == expected, f"{method} {path}: {response.status_code} {response.text}"
        return response.json() if response.content else None

    async def create(self, resource, **data):
        return await self.call("POST", resource, 201, json=data)

    async def update(self, resource, item_id, expected=200, **data):
        return await self.call("PUT", f"{resource}/{item_id}", expected, json=data)

    async def get(self, path, expected=200):
        return await self.call("GET", path, expected)


async def _plan(api, **extra):
    return await api.create(
        "search-plans", plan_status="in_progress", period_start=str(MONDAY),
        period_end=str(MONDAY + timedelta(days=27)), **extra,
    )


async def _goals(api, plan, **targets):
    for metric, target in targets.items():
        await api.create("plan-goals", plan_id=plan["id"], metric=metric, target=target)


def _actuals(report):
    return {g["metric"]: g["actual"] for g in report["goals"]}


@needs_postgres
@pytest.mark.requisito("RF-003")
async def test_registering_moves_the_bars_and_only_what_counts(env):
    api, _, _ = env
    plan = await _plan(api)
    await _goals(api, plan, vacancies_reviewed=4, applications=2, contacts_identified=1, messages_sent=2,
                 new_conversations=1, recruiters_approached=1, interviews=1)

    good = await api.create("vacancies", company="A", exact_role="Architect", fit_percentage=80)
    weak = await api.create("vacancies", company="B", exact_role="Architect", fit_percentage=40)
    assert good["found_date"] == str(TODAY)
    contact = await api.create("networking-contacts", name="R", role_category="specialized_recruiter")
    assert (contact["identified_on"], contact["conversation_state"]) == (str(TODAY), "none")

    applied = await api.create("applications", vacancy_id=good["id"], recruiter_contact_id=contact["id"])
    assert (applied["stage"], applied["fit_at_apply"], applied["warnings"]) == ("applied", 80, [])
    low = await api.create("applications", vacancy_id=weak["id"])
    assert set(low["warnings"]) == {"below_min_fit", "without_contact"}
    assert (await api.get(f"vacancies/{good['id']}"))["process_stage"] == "applied"

    draft = await api.create("contact-interactions", contact_id=contact["id"], content_sent="hola")
    assert (draft["state"], draft["direction"], draft["kind"], draft["sent_at"]) == ("draft", "out", "first", None)
    report = await api.get(f"search-plans/{plan['id']}/week")
    assert _actuals(report) == {
        "vacancies_reviewed": 2, "applications": 1, "contacts_identified": 1, "messages_sent": 0,
        "new_conversations": 0, "recruiters_approached": 0, "interviews": 0,
    }
    assert report["applications_not_counted"] == [low["id"]]
    assert [d["id"] for d in report["drafts"]] == [draft["id"]]

    sent = await api.update("contact-interactions", draft["id"], state="sent")
    assert sent["sent_at"]
    await api.create("contact-interactions", contact_id=contact["id"], state="sent", kind="comment")
    await api.create("contact-interactions", contact_id=contact["id"], direction="in", content_sent="respuesta")
    await api.create("application-interactions", application_id=applied["id"], kind="auto_ack")
    interview = await api.create("interviews", application_id=applied["id"], scheduled_at=calendar.now().isoformat())
    await api.create("interviews", application_id=applied["id"], scheduled_at=calendar.now().isoformat(),
                     state="cancelled")

    report = await api.get("search-plans/active/week")
    assert _actuals(report) == {
        "vacancies_reviewed": 2, "applications": 1, "contacts_identified": 1, "messages_sent": 1,
        "new_conversations": 1, "recruiters_approached": 1, "interviews": 1,
    }
    assert [g["ids"] for g in report["goals"] if g["metric"] == "interviews"] == [[interview["id"]]]
    assert report["completion_percentage"] == round(100 * (0.5 + 0.5 + 1 + 0.5 + 1 + 1 + 1) / 7)
    contact_now = await api.get(f"networking-contacts/{contact['id']}")
    assert (contact_now["contact_status"], contact_now["conversation_state"]) == ("contacted", "replied")


@needs_postgres
@pytest.mark.requisito("RF-007")
async def test_stage_is_written_on_the_application_and_the_vacancy_mirrors_it(env):
    api, _, _ = env
    vacancy = await api.create("vacancies", company="A", exact_role="R")
    detail = await api.update("vacancies", vacancy["id"], 422, process_stage="applied")
    assert "applications" in detail["detail"]
    await api.call("POST", "vacancies", 422, json={"company": "B", "exact_role": "R", "process_stage": "offer"})

    application = await api.create("applications", vacancy_id=vacancy["id"])

    async def stages():
        return (
            (await api.get(f"applications/{application['id']}"))["stage"],
            (await api.get(f"vacancies/{vacancy['id']}"))["process_stage"],
        )

    await api.update("applications", application["id"], stage="screening")
    assert await stages() == ("screening", "screening")
    await api.update("vacancies", vacancy["id"], process_stage="hr_interview")
    assert await stages() == ("hr_interview", "hr_interview")
    await api.update("vacancies", vacancy["id"], 422, process_stage="not_applied")
    await api.update("applications", application["id"], 422, stage="not_applied")
    await api.call("DELETE", f"applications/{application['id']}", 204)
    assert (await api.get(f"vacancies/{vacancy['id']}"))["process_stage"] == "not_applied"


@needs_postgres
@pytest.mark.requisito("RF-002")
async def test_one_active_plan_calculated_completion_and_goal_history(env):
    api, _, maker = env
    plan = await _plan(api, completion_percentage=90)
    refused = await api.call("POST", "search-plans", 422, json={"plan_status": "in_progress"})
    assert plan["id"] in refused["detail"]
    await _goals(api, plan, vacancies_reviewed=2)
    await api.create("vacancies", company="A", exact_role="R")
    await api.update("search-plans", plan["id"], completion_percentage=99)
    assert (await api.get(f"search-plans/{plan['id']}"))["completion_percentage"] == 50
    assert (await api.get("search-plans"))[0]["completion_percentage"] == 50
    overview = await api.get("metrics/search-overview")
    assert overview["active_search_plan"]["completion_percentage"] == 50
    async with maker() as db:
        assert (await db.get(SearchPlan, plan["id"])).completion_percentage == 0  # nunca se persiste

    goal = (await api.get("plan-goals"))[0]
    await api.update("plan-goals", goal["id"], target=1)  # rige desde esta semana: se puede
    old = await api.create(
        "plan-goals", plan_id=plan["id"], metric="applications", target=4,
        from_week=str(MONDAY - timedelta(days=7)),
    )
    await api.update("plan-goals", old["id"], 422, target=1)
    await api.call("POST", "plan-goals", 422, json={"plan_id": plan["id"], "metric": "vacancies_reviewed", "target": 9})
    await api.call("POST", "plan-goals", 422, json={
        "plan_id": plan["id"], "metric": "hours", "target": 9, "from_week": str(MONDAY + timedelta(days=1)),
    })


@needs_postgres
@pytest.mark.requisito("RF-004")
async def test_agenda_hours_follow_ups_summary_and_closing_a_week(env):
    api, _, _ = env
    plan = await _plan(api)
    await _goals(api, plan, hours=4)
    company = await api.create("target-companies", company_name="Acme", last_researched_at=str(TODAY))
    await api.create("plan-companies", plan_id=plan["id"], target_company_id=company["id"], priority=1)
    await api.create("plan-goals", plan_id=plan["id"], metric="companies_researched", scope="period", target=7)
    block = await api.create("plan-blocks", plan_id=plan["id"], weekday=TODAY.weekday(), start_time="09:00",
                             end_time="11:00", activity="Canal relacional")
    reserved = await api.create("plan-blocks", plan_id=plan["id"], weekday=TODAY.weekday(), start_time="15:00",
                                end_time="18:00", activity="Reservado", is_blocked=True)
    other_day = await api.create("plan-blocks", plan_id=plan["id"], weekday=(TODAY.weekday() + 1) % 7,
                                 start_time="09:00", end_time="10:00", activity="Seguimiento")
    await api.call("POST", "plan-blocks", 422, json={
        "plan_id": plan["id"], "weekday": 0, "start_time": "11:00", "end_time": "09:00", "activity": "x",
    })
    done = await api.create("plan-block-logs", block_id=block["id"])
    assert (done["date"], done["minutes"]) == (str(TODAY), 120)
    await api.call("POST", "plan-block-logs", 409, json={"block_id": block["id"]})
    await api.call("POST", "plan-block-logs", 422, json={"block_id": reserved["id"]})
    await api.call("POST", "plan-block-logs", 422, json={"block_id": other_day["id"]})

    contact = await api.create("networking-contacts", name="C")
    await api.call("POST", "follow-ups", 422, json={"due_on": str(TODAY), "action": "escribir"})
    follow = await api.create("follow-ups", contact_id=contact["id"], due_on=str(TODAY - timedelta(days=1)),
                              action="escribir")

    report = await api.get(f"search-plans/{plan['id']}/week?start={TODAY}")
    assert report["hours"] == {"logged": 2.0, "planned": 3.0}
    assert _actuals(report) == {"hours": 2.0, "companies_researched": 1}
    assert [f["id"] for f in report["follow_ups"]] == [follow["id"]]
    assert "follow_up_overdue" in [w["code"] for w in report["warnings"]]
    today_blocks = report["agenda"][TODAY.weekday()]["blocks"]
    assert [b["log_id"] for b in today_blocks] == [done["id"], None]

    closed = await api.call("POST", f"search-plans/{plan['id']}/weeks/{MONDAY}/close", 200,
                            json={"review": "bien"})
    assert closed["snapshot"]["completion_percentage"] == 50
    await api.call("POST", f"search-plans/{plan['id']}/weeks/{MONDAY}/close", 409)
    await api.call("POST", f"search-plans/{plan['id']}/weeks/{MONDAY + timedelta(days=7)}/close", 422)
    await api.call("DELETE", f"plan-block-logs/{done['id']}", 204)
    summary = await api.get(f"search-plans/{plan['id']}/summary")
    assert summary["weeks"][0]["closed"] is True
    assert summary["weeks"][0]["goals"]["hours:week"] == {"target": 4, "actual": 2.0}  # la foto no cambia
    assert summary["completion_percentage"] == 50
    assert summary["totals"]["companies_researched"] == 1


@needs_postgres
@pytest.mark.requisito("RF-011")
async def test_records_of_another_user_are_not_reachable_or_linkable(env):
    api, other, _ = env
    plan = await _plan(api)
    vacancy = await api.create("vacancies", company="A", exact_role="R")
    contact = await api.create("networking-contacts", name="C")
    await other.get(f"search-plans/{plan['id']}/week", 404)
    await other.call("POST", "applications", 422, json={"vacancy_id": vacancy["id"]})
    await other.call("POST", "plan-goals", 422, json={"plan_id": plan["id"], "metric": "hours", "target": 1})
    await other.call("POST", "contact-interactions", 422, json={"contact_id": contact["id"]})
    await other.get("search-plans/active/week", 404)


@needs_postgres
@pytest.mark.requisito("RF-009")
async def test_weekly_view_counts_each_application_once_and_cuts_in_mexico_city(env):
    api, _, maker = env
    async with maker() as db:
        migration = ScriptDirectory(str(_API / "alembic")).get_revision("a1c5e7f9b2d4").module
        await db.execute(text(migration._VIEW))
        await db.commit()
    vacancy = await api.create("vacancies", company="A", exact_role="R")
    application = await api.create("applications", vacancy_id=vacancy["id"],
                                   applied_at="2026-12-28T05:00:00+00:00")  # domingo 27 en CDMX
    for _ in range(2):
        await api.create("interviews", application_id=application["id"], scheduled_at="2026-12-29T16:00:00+00:00")
    rows = await api.get("metrics/weekly")
    assert [(r["week_start"], r["applications_sent"], r["responses_received"], r["interviews_scheduled"])
            for r in rows] == [("2026-12-21", 1, 1, 2)]
    async with maker() as db:
        await db.execute(text("DROP VIEW search_metrics_view"))
        await db.commit()


@needs_postgres
@pytest.mark.requisito("RF-012")
async def test_reconcile_loads_the_plan_once_and_creates_no_application(env):
    approved = {
        "name": "Rol", "capacity_hours": 2,
        "goals": [["vacancies_reviewed", "week", 3], ["interviews", "period", 1]],
        "channels": [["Canal A", 3], ["Canal B", 2]],
        "agenda": [[0, "09:00", "11:00", "Canal"], [3, "15:00", "23:59", "Reservado", True]],
        "companies": {"1": ["acme"], "2": ["ausente"]},
    }
    _, _, maker = env
    async with maker() as db:
        db.add_all([
            SearchPlan(id="spl-4", user_id="usr-1", plan_status="in_progress", lessons_learned="se queda"),
            SearchPlan(id="spl-5", user_id="usr-1", plan_status="not_started", period_start=date(2026, 12, 29)),
            TargetCompany(id="tco-1", user_id="usr-1", company_name="Acme Labs"),
            Vacancy(id="vac-1", user_id="usr-1", company="A", exact_role="R", process_stage="applied"),
        ])
        await db.commit()
    async with maker() as db:
        dry = await reconcile_script.reconcile(db, "spl-5", approved, "spl-4")
    assert dry["blocks"] == 2 and len(dry["goals"]) == 2 and len(dry["channels"]) == 2
    async with maker() as db:
        assert (await db.execute(text("select count(*) from plan_goals"))).scalar() == 0
        first = await reconcile_script.reconcile(db, "spl-5", approved, "spl-4", apply=True)
    assert first["vacancies_without_application"][0]["id"] == "vac-1"
    assert first["companies_not_found"] == ["ausente"] and first["companies"] == ["tco-1"]
    async with maker() as db:
        second = await reconcile_script.reconcile(db, "spl-5", approved, "spl-4", apply=True)
        assert (second["goals"], second["channels"], second["blocks"], second["companies"]) == ([], [], 0, [])
        old = await db.get(SearchPlan, "spl-4")
        assert (old.plan_status, old.lessons_learned) == ("cancelled", "se queda")
        assert (await db.execute(text("select count(*) from applications"))).scalar() == 0
        hours = await db.execute(text(
            "select sum(extract(epoch from end_time - start_time)) / 3600 from plan_blocks where not is_blocked"
        ))
        assert float(hours.scalar()) == 2


@pytest.mark.requisito("RF-013")
def test_plan_weeks_fold_a_stub_into_the_last_one():
    weeks = calendar.plan_weeks(date(2030, 1, 1), date(2030, 1, 28))
    assert [w for w, _ in weeks] == [date(2029, 12, 31), date(2030, 1, 7), date(2030, 1, 14), date(2030, 1, 21)]
    assert weeks[-1][1] == date(2030, 1, 28)
    assert calendar.plan_weeks(date(2030, 1, 7), date(2030, 1, 17))[-1] == (date(2030, 1, 14), date(2030, 1, 20))


@needs_postgres
@pytest.mark.requisito("RF-013")
async def test_summary_lists_every_week_with_its_figures_and_the_channels_warn(env):
    api, other, _ = env
    plan = await _plan(api, weekly_capacity_hours=10)
    await _goals(api, plan, vacancies_reviewed=5, applications=2)
    await api.create("plan-goals", plan_id=plan["id"], metric="companies_researched", scope="period", target=3)
    hours = [("Canal A", 6), ("Canal B", 4), ("Canal C", 3)]
    for position, (name, value) in enumerate(hours):
        await api.create("plan-channels", plan_id=plan["id"], name=name, weekly_hours=value, position=position)
    await api.call("POST", "plan-channels", 409, json={"plan_id": plan["id"], "name": "Canal A", "weekly_hours": 1})
    await other.call("POST", "plan-channels", 422, json={"plan_id": plan["id"], "name": "x", "weekly_hours": 1})
    await api.create("vacancies", company="A", exact_role="R")
    await api.create("target-companies", company_name="Acme", last_researched_at=str(TODAY))
    company = (await api.get("target-companies"))[0]
    await api.create("plan-companies", plan_id=plan["id"], target_company_id=company["id"])

    summary = await api.get("search-plans/active/summary")
    assert [w["status"] for w in summary["weeks"]] == ["current", "future", "future", "future"]
    first, later = summary["weeks"][0]["figures"], summary["weeks"][1]["figures"]
    assert first["vacancies_reviewed"] == {"target": 5, "actual": 1, "scope": "week"}
    assert first["companies_researched"] == {"target": 3, "actual": 1, "scope": "period"}
    assert first["messages_sent"] == {"target": None, "actual": 0, "scope": None}
    assert later["applications"] == {"target": 2, "actual": None, "scope": "week"}
    total = summary["figures_total"]
    assert total["vacancies_reviewed"] == {"target": 20, "actual": 1, "scope": "week"}
    assert total["companies_researched"] == {"target": 3, "actual": 1, "scope": "period"}
    assert [c["name"] for c in summary["channels"]] == [name for name, _ in hours]
    assert (summary["channel_hours"], summary["plan"]["weekly_capacity_hours"]) == (13, 10)
    assert [w["code"] for w in summary["warnings"]] == ["channels_over_capacity"]
    week = await api.get("search-plans/active/week")
    assert week["channel_hours"] == 13 and "channels_over_capacity" in [w["code"] for w in week["warnings"]]
