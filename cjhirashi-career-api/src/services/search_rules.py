"""
Write rules of the job-search resources (spec 015).

`CareerRepository` calls them, so the REST API and the agents share one rule.
Each resource is a `WriteRules` variant; resources without one use the no-op base.
"""
from typing import Any, Optional, Sequence

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm.attributes import set_committed_value

from models.application import Application
from models.application_interaction import ApplicationInteraction
from models.contact_interaction import ContactInteraction
from models.cover_letter_version import CoverLetterVersion
from models.cv_version import CVVersion
from models.market_segment import MarketSegment
from models.networking_contact import NetworkingContact
from models.search_plan import SearchPlan
from models.search_plan_parts import PlanBlock, PlanGoal
from models.search_platform import SearchPlatform
from models.target_company import TargetCompany
from models.target_role import TargetRole
from models.vacancy import Vacancy
from services import plan_progress, search_calendar as calendar
from services.message_state import application_message_kind, contact_message_state
from services.vacancy_stage import prepare_vacancy_write

NOT_APPLIED = "not_applied"
RESULTS_OF_A_HELD_INTERVIEW = ("advanced", "rejected", "under_consideration")


class RuleViolation(ValueError):
    """A write that breaks a domain rule; the API answers 422."""


async def _owned(db: AsyncSession, model, user_id: str, item_id: str):
    obj = (
        await db.execute(select(model).where(model.id == item_id, model.user_id == user_id))
    ).scalar_one_or_none()
    if obj is None:
        raise RuleViolation(f"{item_id} no existe en {model.__tablename__}")
    return obj


def _merged(data: dict, current: Any, field: str) -> Any:
    return data[field] if field in data else getattr(current, field, None)


def _without_nulls(data: dict, *fields: str) -> dict:
    """A null here means «not sent»: keep the default or the stored value."""
    return {key: value for key, value in data.items() if not (key in fields and value is None)}


class WriteRules:
    """Base variant: only checks that referenced rows belong to the same user."""

    owned: dict = {}

    async def validate(self, db: AsyncSession, user_id: str, data: dict, current: Any) -> dict:
        for field, model in self.owned.items():
            if data.get(field):
                await _owned(db, model, user_id, data[field])
        return await self.prepare(db, user_id, data, current)

    async def prepare(self, db: AsyncSession, user_id: str, data: dict, current: Any) -> dict:
        return data

    async def after_write(self, db: AsyncSession, user_id: str, obj: Any, before: dict) -> None:
        """`before` holds the previous values of the written fields; empty on create."""

    async def after_delete(self, db: AsyncSession, user_id: str, obj: Any) -> None:
        pass

    async def decorate(self, db: AsyncSession, user_id: str, rows: Sequence[Any]) -> None:
        """Adds calculated values to rows being read, without marking them dirty."""


class SearchPlanRules(WriteRules):
    owned = {"target_role_id": TargetRole, "replaces_plan_id": SearchPlan}

    async def prepare(self, db, user_id, data, current):
        data = _without_nulls(data, "min_fit", "require_contact")
        data.pop("completion_percentage", None)  # RF-008: calculated
        if _merged(data, current, "plan_status") == "in_progress":
            stmt = select(SearchPlan.id).where(
                SearchPlan.user_id == user_id, SearchPlan.plan_status == "in_progress"
            )
            if current is not None:
                stmt = stmt.where(SearchPlan.id != current.id)
            other = (await db.execute(stmt)).scalars().first()
            if other:
                raise RuleViolation(
                    f"Ya hay un plan activo ({other}). Márcalo completed o cancelled antes de activar otro."
                )
        return data

    async def decorate(self, db, user_id, rows):
        for plan in rows:
            value = await plan_progress.plan_completion(db, user_id, plan)
            if value is not None:
                set_committed_value(plan, "completion_percentage", value)


class VacancyRules(WriteRules):
    owned = {
        "target_company_id": TargetCompany, "search_platform_id": SearchPlatform,
        "cv_version_id": CVVersion, "contact_id": NetworkingContact,
    }

    async def prepare(self, db, user_id, data, current):
        stage = data.get("process_stage")
        if current is None:
            if stage and stage != NOT_APPLIED:
                raise RuleViolation(
                    "Una vacante nueva entra como not_applied; crea después su postulación (applications)."
                )
            return {**data, "found_date": data.get("found_date") or calendar.today()}
        if "found_date" in data and data["found_date"] is None:
            if current.found_date is not None:
                raise RuleViolation("found_date no puede quedar vacía")
            data.pop("found_date")
        if stage and stage != current.process_stage:
            has_application = await latest_application(db, user_id, current.id) is not None
            if stage != NOT_APPLIED and not has_application:
                raise RuleViolation(
                    f"{current.id} no tiene postulación: créala en applications con vacancy_id={current.id}; "
                    "al crearla la etapa pasa a applied y después puedes avanzarla."
                )
            if stage == NOT_APPLIED and has_application:
                raise RuleViolation("La vacante tiene postulación; no puede volver a not_applied sin borrarla.")
        return data

    async def after_write(self, db, user_id, obj, before):
        if "process_stage" not in before or before["process_stage"] == obj.process_stage:
            return
        application = await latest_application(db, user_id, obj.id)
        if application is not None:
            application.stage = obj.process_stage


async def latest_application(db: AsyncSession, user_id: str, vacancy_id: str) -> Optional[Application]:
    stmt = (
        select(Application)
        .where(Application.user_id == user_id, Application.vacancy_id == vacancy_id)
        .order_by(Application.applied_at.desc().nulls_last(), Application.created_at.desc())
        .limit(1)
    )
    return (await db.execute(stmt)).scalar_one_or_none()


def _move_vacancy(vacancy: Vacancy, stage: str) -> None:
    if vacancy.process_stage != stage:
        changes = prepare_vacancy_write({"process_stage": stage}, current_stage=vacancy.process_stage)
        for key, value in changes.items():
            setattr(vacancy, key, value)


async def _mirror_stage(db: AsyncSession, user_id: str, vacancy_id: str) -> None:
    """The vacancy shows the stage of its latest application."""
    vacancy = await _owned(db, Vacancy, user_id, vacancy_id)
    application = await latest_application(db, user_id, vacancy_id)
    if application is None:
        _move_vacancy(vacancy, NOT_APPLIED)
    elif application.stage:
        _move_vacancy(vacancy, application.stage)


class ApplicationRules(WriteRules):
    owned = {
        "vacancy_id": Vacancy, "cv_version_id": CVVersion, "cover_letter_version_id": CoverLetterVersion,
        "recruiter_contact_id": NetworkingContact, "contact_at_apply": NetworkingContact,
        "market_segment_id": MarketSegment,
    }

    async def prepare(self, db, user_id, data, current):
        data = _without_nulls(data, "origin", "stage")
        if data.get("stage") == NOT_APPLIED:
            raise RuleViolation("Una postulación no puede estar en not_applied")
        if current is not None:
            return data
        vacancy = await _owned(db, Vacancy, user_id, data["vacancy_id"])
        defaults = {
            "stage": vacancy.process_stage if vacancy.process_stage != NOT_APPLIED else "applied",
            "fit_at_apply": vacancy.fit_percentage,
            "contact_at_apply": data.get("recruiter_contact_id") or vacancy.contact_id,
        }
        if data.get("origin") != "rebuilt":
            defaults["applied_at"] = calendar.now()
        return {**data, **{k: v for k, v in defaults.items() if data.get(k) is None}}

    async def after_write(self, db, user_id, obj, before):
        if before and not {"stage", "vacancy_id"} & set(before):
            return
        await db.flush()
        for vacancy_id in {obj.vacancy_id, before.get("vacancy_id", obj.vacancy_id)}:
            await _mirror_stage(db, user_id, vacancy_id)

    async def after_delete(self, db, user_id, obj):
        await _mirror_stage(db, user_id, obj.vacancy_id)

    async def decorate(self, db, user_id, rows):
        plan = await plan_progress.active_plan(db, user_id)
        for application in rows:
            application.warnings = plan_progress.application_warnings(application, plan)


class ApplicationInteractionRules(WriteRules):
    owned = {"application_id": Application}

    async def prepare(self, db, user_id, data, current):
        if current is not None and "status" not in data:
            return data
        kind, direction = application_message_kind(data.get("status"))
        for field, value in (("kind", kind), ("direction", direction)):
            if value and not _merged(data, current, field):
                data[field] = value
        kind = _merged(data, current, "kind")
        if kind and not _merged(data, current, "direction"):
            data["direction"] = "out" if kind == "submission" else "in"
        return data


class InterviewRules(WriteRules):
    owned = {"application_id": Application}

    async def prepare(self, db, user_id, data, current):
        data = _without_nulls(data, "state")
        held = data.get("interview_result") in RESULTS_OF_A_HELD_INTERVIEW
        if current is None:
            return {**data, "state": data.get("state") or ("done" if held else "scheduled")}
        if held and "state" not in data and current.state in (None, "scheduled"):
            data["state"] = "done"
        return data


class NetworkingContactRules(WriteRules):
    owned = {"target_company_id": TargetCompany}

    async def prepare(self, db, user_id, data, current):
        data = _without_nulls(data, "identified_on")
        if current is None:
            data.setdefault("identified_on", calendar.today())
        return data

    async def decorate(self, db, user_id, rows):
        if not rows:
            return
        stmt = select(ContactInteraction).where(
            ContactInteraction.user_id == user_id,
            ContactInteraction.contact_id.in_([row.id for row in rows]),
        )
        messages: dict = {}
        for message in (await db.execute(stmt)).scalars():
            messages.setdefault(message.contact_id, []).append(message)
        for contact in rows:
            contact.conversation_state = plan_progress.conversation_state(messages.get(contact.id, []))


class ContactInteractionRules(WriteRules):
    owned = {"contact_id": NetworkingContact, "related_vacancy_id": Vacancy, "application_id": Application}

    async def prepare(self, db, user_id, data, current):
        data = _without_nulls(data, "direction", "state", "kind", "sent_at")
        direction = _merged(data, current, "direction") or "out"
        if current is None:
            data["direction"] = direction
            if direction == "in":
                data.setdefault("kind", "reply")
                data.setdefault("sent_at", data.get("interaction_at") or calendar.now())
                return data
            data.setdefault("state", contact_message_state(data.get("status")) or "draft")
            data.setdefault("kind", await self._outgoing_kind(db, user_id, data["contact_id"]))
            if data["state"] == "sent":
                data.setdefault("sent_at", data.get("interaction_at") or calendar.now())
            return data
        if direction == "out":
            if "state" not in data and "status" in data and current.state in (None, "draft"):
                state = contact_message_state(data["status"])
                if state:
                    data["state"] = state
            if data.get("state") == "sent" and not _merged(data, current, "sent_at"):
                data["sent_at"] = calendar.now()
        return data

    async def _outgoing_kind(self, db, user_id, contact_id) -> str:
        stmt = select(ContactInteraction.id).where(
            ContactInteraction.user_id == user_id,
            ContactInteraction.contact_id == contact_id,
            ContactInteraction.state == "sent",
        ).limit(1)
        return "followup" if (await db.execute(stmt)).scalar_one_or_none() else "first"

    async def after_write(self, db, user_id, obj, before):
        if obj.direction == "out" and obj.state == "sent" and obj.kind != "comment":
            contact = await _owned(db, NetworkingContact, user_id, obj.contact_id)
            if contact.contact_status == "pending":
                contact.contact_status = "contacted"


class TargetCompanyRules(WriteRules):
    owned = {"best_fit_role_id": TargetRole, "weak_tie_contact_id": NetworkingContact}


class PlanGoalRules(WriteRules):
    owned = {"plan_id": SearchPlan}

    async def prepare(self, db, user_id, data, current):
        data = _without_nulls(data, "metric", "scope", "target")
        from_week = _merged(data, current, "from_week")
        if from_week and from_week.weekday() != 0:
            raise RuleViolation("from_week debe ser un lunes")
        if current is not None and self._rewrites_history(data, current):
            raise RuleViolation(
                "Esta meta ya rigió semanas pasadas: crea otra con el mismo metric y from_week=lunes de esta semana."
            )
        stmt = select(PlanGoal).where(
            PlanGoal.user_id == user_id,
            PlanGoal.plan_id == _merged(data, current, "plan_id"),
            PlanGoal.metric == _merged(data, current, "metric"),
            PlanGoal.scope == (_merged(data, current, "scope") or "week"),
        )
        for goal in (await db.execute(stmt)).scalars():
            if goal.from_week == from_week and (current is None or goal.id != current.id):
                raise RuleViolation(f"Ya existe esa meta ({goal.id}) para la misma semana de inicio")
        return data

    @staticmethod
    def _rewrites_history(data: dict, current: PlanGoal) -> bool:
        changed = any(k in data and data[k] != getattr(current, k) for k in ("metric", "scope", "target", "from_week"))
        start = current.from_week or calendar.monday_of(calendar.local_date(current.created_at))
        return changed and start < calendar.monday_of(calendar.today())


class PlanChannelRules(WriteRules):
    owned = {"plan_id": SearchPlan}

    async def prepare(self, db, user_id, data, current):
        return _without_nulls(data, "name", "weekly_hours")


class PlanBlockRules(WriteRules):
    owned = {"plan_id": SearchPlan}

    async def prepare(self, db, user_id, data, current):
        data = _without_nulls(data, "weekday", "start_time", "end_time", "activity", "is_blocked")
        if _merged(data, current, "end_time") <= _merged(data, current, "start_time"):
            raise RuleViolation("end_time debe ser posterior a start_time")
        return data


class PlanBlockLogRules(WriteRules):
    owned = {"block_id": PlanBlock}

    async def prepare(self, db, user_id, data, current):
        data = _without_nulls(data, "date", "minutes")
        block = await _owned(db, PlanBlock, user_id, _merged(data, current, "block_id"))
        day = _merged(data, current, "date") or calendar.today()
        if block.is_blocked:
            raise RuleViolation("Ese bloque está reservado; no registra horas")
        if day.weekday() != block.weekday:
            raise RuleViolation(f"El bloque {block.id} no cae en {day.isoformat()}")
        if current is None:
            data.setdefault("date", day)
            data.setdefault("minutes", calendar.minutes_between(block.start_time, block.end_time))
        return data


class PlanCompanyRules(WriteRules):
    owned = {"plan_id": SearchPlan, "target_company_id": TargetCompany}


class PlanWeekRules(WriteRules):
    owned = {"plan_id": SearchPlan}

    async def prepare(self, db, user_id, data, current):
        data = _without_nulls(data, "week_start")
        week = _merged(data, current, "week_start")
        if week.weekday() != 0:
            raise RuleViolation("week_start debe ser un lunes")
        return data


class FollowUpRules(WriteRules):
    owned = {"application_id": Application, "contact_id": NetworkingContact}

    async def prepare(self, db, user_id, data, current):
        data = _without_nulls(data, "due_on", "action")
        if not (_merged(data, current, "application_id") or _merged(data, current, "contact_id")):
            raise RuleViolation("Un seguimiento necesita application_id o contact_id")
        return data


_NO_RULES = WriteRules()
_RULES = {
    "search-plans": SearchPlanRules(),
    "vacancies": VacancyRules(),
    "applications": ApplicationRules(),
    "application-interactions": ApplicationInteractionRules(),
    "interviews": InterviewRules(),
    "networking-contacts": NetworkingContactRules(),
    "contact-interactions": ContactInteractionRules(),
    "target-companies": TargetCompanyRules(),
    "plan-goals": PlanGoalRules(),
    "plan-channels": PlanChannelRules(),
    "plan-blocks": PlanBlockRules(),
    "plan-block-logs": PlanBlockLogRules(),
    "plan-companies": PlanCompanyRules(),
    "plan-weeks": PlanWeekRules(),
    "follow-ups": FollowUpRules(),
}


def rules_for(resource_key: Optional[str]) -> WriteRules:
    return _RULES.get(resource_key or "", _NO_RULES)
