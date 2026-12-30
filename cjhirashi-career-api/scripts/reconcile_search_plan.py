#!/usr/bin/env python3
"""
Loads an approved search plan into the model of spec 015 and reconciles old rows.

The plan itself (goals, agenda, target companies) is personal data: it comes from a JSON file
kept outside the repository, with `name`, `capacity_hours`, `goals` [[metric, scope, target]],
`channels` [[name, weekly hours]], `agenda` [[weekday (0 = Monday), start, end, activity, blocked?]]
and `companies` {priority: [start of the company name]}.

It only fills what is empty: no text is changed, nothing is deleted and no
application is created (vacancies without one are listed for the owner to review).
Run it after the migration. Dry run unless `--apply` is given.

Usage: python scripts/reconcile_search_plan.py --plan <id> --data <plan.json> [--replaces <id>] [--apply]
"""
import argparse
import asyncio
import json
import re
import sys
from datetime import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from sqlalchemy import select  # noqa: E402

import models  # noqa: E402,F401
from models.application import Application  # noqa: E402
from models.application_interaction import ApplicationInteraction  # noqa: E402
from models.contact_interaction import ContactInteraction  # noqa: E402
from models.search_plan import SearchPlan  # noqa: E402
from models.search_plan_parts import PlanBlock, PlanChannel, PlanCompany, PlanGoal  # noqa: E402
from models.search_platform import SearchPlatform  # noqa: E402
from models.target_company import TargetCompany  # noqa: E402
from models.vacancy import Vacancy  # noqa: E402
from services.message_state import application_message_kind, contact_message_state  # noqa: E402

async def _all(db, model, user_id, *where):
    stmt = select(model).where(model.user_id == user_id, *where).order_by(model.created_at, model.id)
    return list((await db.execute(stmt)).scalars())


async def _load_plan(db, plan, approved, replaces, report):
    user_id = plan.user_id
    for field, value in (
        ("name", approved["name"]), ("weekly_capacity_hours", approved["capacity_hours"]),
        ("replaces_plan_id", replaces),
    ):
        if value and getattr(plan, field) is None:
            setattr(plan, field, value)
            report["plan"][field] = value

    present = {(g.metric, g.scope) for g in await _all(db, PlanGoal, user_id, PlanGoal.plan_id == plan.id)}
    for metric, scope, target in approved["goals"]:
        if (metric, scope) not in present:
            db.add(PlanGoal(user_id=user_id, plan_id=plan.id, metric=metric, scope=scope, target=target))
            report["goals"].append(f"{metric}:{scope}={target}")

    if not await _all(db, PlanChannel, user_id, PlanChannel.plan_id == plan.id):
        for position, (name, hours) in enumerate(approved.get("channels", [])):
            db.add(PlanChannel(user_id=user_id, plan_id=plan.id, name=name, weekly_hours=hours, position=position))
            report["channels"].append(f"{name}={hours}")

    if not await _all(db, PlanBlock, user_id, PlanBlock.plan_id == plan.id):
        for weekday, start, end, activity, *blocked in approved["agenda"]:
            db.add(PlanBlock(
                user_id=user_id, plan_id=plan.id, weekday=weekday, start_time=time.fromisoformat(start),
                end_time=time.fromisoformat(end), activity=activity, is_blocked=bool(blocked and blocked[0]),
            ))
            report["blocks"] += 1

    linked = {c.target_company_id for c in await _all(db, PlanCompany, user_id, PlanCompany.plan_id == plan.id)}
    companies = await _all(db, TargetCompany, user_id)
    for priority, names in approved["companies"].items():
        for name in names:
            found = [c for c in companies if c.company_name.lower().startswith(name.lower())]
            if len(found) != 1:
                report["companies_not_found"].append(name)
            elif found[0].id not in linked:
                db.add(PlanCompany(
                    user_id=user_id, plan_id=plan.id, target_company_id=found[0].id, priority=int(priority),
                ))
                report["companies"].append(found[0].id)


async def _reconcile_messages(db, user_id, report):
    contacted = set()
    for row in await _all(db, ContactInteraction, user_id):
        if row.state is not None or row.direction == "in":
            continue
        state = contact_message_state(row.status)
        if state is None:
            report["doubtful_contact_messages"].append({"id": row.id, "status": row.status})
            continue
        row.direction, row.state = "out", state
        if state == "sent":
            row.kind = row.kind or ("followup" if row.contact_id in contacted else "first")
            row.sent_at = row.sent_at or row.interaction_at
            contacted.add(row.contact_id)
        report["contact_messages"][state] = report["contact_messages"].get(state, 0) + 1

    for row in await _all(db, ApplicationInteraction, user_id):
        if row.kind is not None:
            continue
        kind, direction = application_message_kind(row.status)
        if kind is None:
            report["doubtful_application_messages"].append({"id": row.id, "status": row.status})
            continue
        row.kind, row.direction = kind, row.direction or direction
        report["application_messages"][kind] = report["application_messages"].get(kind, 0) + 1


def _names_platform(source: str, name: str) -> bool:
    """A clear match: the platform alone, or with «Easy Apply» / «job N». Mixed sources stay as text."""
    return re.fullmatch(rf"{re.escape(name.lower())}( easy apply| jobs?( \d+)?)?", source.strip().lower()) is not None


async def _link_platforms(db, user_id, report):
    platforms = await _all(db, SearchPlatform, user_id)
    for vacancy in await _all(db, Vacancy, user_id, Vacancy.search_platform_id.is_(None)):
        found = [p for p in platforms if _names_platform(vacancy.source or "", p.name)]
        if len(found) == 1:
            vacancy.search_platform_id = found[0].id
            report["platforms_linked"] += 1


async def reconcile(db, plan_id: str, approved: dict, replaces: str | None = None, apply: bool = False) -> dict:
    plan = await db.get(SearchPlan, plan_id)
    if plan is None:
        raise SystemExit(f"No existe el plan {plan_id}")
    report = {
        "applied": apply, "plan": {}, "goals": [], "channels": [], "blocks": 0, "companies": [], "companies_not_found": [],
        "contact_messages": {}, "application_messages": {}, "doubtful_contact_messages": [],
        "doubtful_application_messages": [], "platforms_linked": 0,
    }
    if replaces:
        old = await db.get(SearchPlan, replaces)
        if old is None or old.user_id != plan.user_id:
            raise SystemExit(f"No existe el plan {replaces}")
        if old.plan_status == "in_progress":
            old.plan_status = "cancelled"
            report["plan"]["cancelled"] = replaces
    await _load_plan(db, plan, approved, replaces, report)
    await _reconcile_messages(db, plan.user_id, report)
    await _link_platforms(db, plan.user_id, report)

    applied = {a.vacancy_id for a in await _all(db, Application, plan.user_id)}
    report["vacancies_without_application"] = [
        {"id": v.id, "company": v.company, "role": v.exact_role, "stage": v.process_stage, "source": v.source}
        for v in await _all(db, Vacancy, plan.user_id)
        if v.process_stage != "not_applied" and v.id not in applied
    ]
    if apply:
        await db.commit()
    else:
        await db.rollback()
    return report


async def _main(args) -> None:
    from database import AsyncSessionLocal, engine

    approved = json.loads(Path(args.data).read_text(encoding="utf-8"))
    async with AsyncSessionLocal() as db:
        report = await reconcile(db, args.plan, approved, args.replaces, args.apply)
        print(json.dumps(report, ensure_ascii=False, indent=1))
    await engine.dispose()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--plan", required=True)
    parser.add_argument("--data", required=True)
    parser.add_argument("--replaces")
    parser.add_argument("--apply", action="store_true")
    asyncio.run(_main(parser.parse_args()))
