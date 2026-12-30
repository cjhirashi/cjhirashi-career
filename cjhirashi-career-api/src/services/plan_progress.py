"""
Weekly progress of a job-search plan (spec 015): everything is calculated from
what was registered, and every figure returns the ids that make it up.
"""
from dataclasses import dataclass, field
from datetime import date, timedelta
from typing import Any, Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from models.application import Application
from models.application_interaction import ApplicationInteraction
from models.contact_interaction import ContactInteraction
from models.interview import Interview
from models.networking_contact import NetworkingContact
from models.search_plan import SearchPlan
from models.search_plan_parts import (
    FollowUp, PlanBlock, PlanBlockLog, PlanChannel, PlanCompany, PlanGoal, PlanWeek,
)
from models.target_company import TargetCompany
from models.vacancy import Vacancy
from services import search_calendar as calendar
from services.search_catalog import DEFAULT_MIN_FIT, GOAL_METRICS


@dataclass
class PlanData:
    """Everything a plan report needs, loaded once."""

    plan: SearchPlan
    goals: list = field(default_factory=list)
    channels: list = field(default_factory=list)
    blocks: list = field(default_factory=list)
    logs: list = field(default_factory=list)
    companies: list = field(default_factory=list)  # (PlanCompany, TargetCompany)
    weeks: dict = field(default_factory=dict)      # week_start -> PlanWeek
    vacancies: list = field(default_factory=list)
    applications: list = field(default_factory=list)
    replies: list = field(default_factory=list)    # ids of applications a person answered
    contacts: list = field(default_factory=list)
    messages: list = field(default_factory=list)
    interviews: list = field(default_factory=list)
    follow_ups: list = field(default_factory=list)


async def _all(db: AsyncSession, model, user_id: str, *where) -> list:
    stmt = select(model).where(model.user_id == user_id, *where).order_by(model.created_at, model.id)
    return list((await db.execute(stmt)).scalars())


async def active_plan(db: AsyncSession, user_id: str) -> Optional[SearchPlan]:
    rows = await _all(db, SearchPlan, user_id, SearchPlan.plan_status == "in_progress")
    return rows[-1] if rows else None


async def load(db: AsyncSession, user_id: str, plan: SearchPlan) -> PlanData:
    data = PlanData(plan=plan)
    data.goals = await _all(db, PlanGoal, user_id, PlanGoal.plan_id == plan.id)
    channels = await _all(db, PlanChannel, user_id, PlanChannel.plan_id == plan.id)
    data.channels = sorted(channels, key=lambda c: (c.position is None, c.position or 0, c.name))
    data.blocks = await _all(db, PlanBlock, user_id, PlanBlock.plan_id == plan.id)
    data.logs = await _all(db, PlanBlockLog, user_id, PlanBlockLog.block_id.in_([b.id for b in data.blocks]))
    links = await _all(db, PlanCompany, user_id, PlanCompany.plan_id == plan.id)
    companies = {c.id: c for c in await _all(db, TargetCompany, user_id)}
    data.companies = [(link, companies[link.target_company_id]) for link in links]
    data.weeks = {w.week_start: w for w in await _all(db, PlanWeek, user_id, PlanWeek.plan_id == plan.id)}
    data.vacancies = await _all(db, Vacancy, user_id)
    data.applications = await _all(db, Application, user_id)
    data.contacts = await _all(db, NetworkingContact, user_id)
    data.messages = await _all(db, ContactInteraction, user_id)
    data.interviews = await _all(db, Interview, user_id)
    data.follow_ups = await _all(db, FollowUp, user_id)
    human = await _all(db, ApplicationInteraction, user_id, ApplicationInteraction.kind == "human_reply")
    data.replies = {r.application_id for r in human} | {
        i.application_id for i in data.interviews if i.state != "cancelled"
    }
    return data


# ---------------------------------------------------------------------------
# Messages
# ---------------------------------------------------------------------------
def _sent_on(message) -> Optional[date]:
    """Day an outgoing message was sent; None while it has not been."""
    if (message.direction or "out") != "out" or message.state != "sent" or message.kind == "comment":
        return None
    moment = message.sent_at or message.interaction_at
    return calendar.local_date(moment) if moment else None


def _replied_on(message) -> Optional[date]:
    """Day the contact answered: an incoming row, or the answer noted on an older row."""
    if message.kind == "comment":
        return None
    if message.direction == "in":
        moment = message.sent_at or message.interaction_at
    elif (message.response_received or "").strip():
        moment = message.interaction_at or message.sent_at
    else:
        return None
    return calendar.local_date(moment) if moment else None


def conversation_state(messages: list) -> str:
    if any(_replied_on(m) for m in messages):
        return "replied"
    if any(_sent_on(m) for m in messages):
        return "sent"
    if any(m.state in ("draft", "approved") for m in messages):
        return "drafted"
    return "none"


def _first_day_per_contact(messages: list, day_of) -> dict:
    """contact_id -> (first day, id of that message)."""
    first: dict = {}
    for message in messages:
        day = day_of(message)
        if day and (message.contact_id not in first or day < first[message.contact_id][0]):
            first[message.contact_id] = (day, message.id)
    return first


# ---------------------------------------------------------------------------
# Metrics: each one returns the ids that count between two local days
# ---------------------------------------------------------------------------
def _inside(day: Optional[date], first: date, last: date) -> bool:
    return day is not None and first <= day <= last


def _applications_between(data: PlanData, first: date, last: date) -> list:
    return [
        a for a in data.applications
        if a.applied_at and _inside(calendar.local_date(a.applied_at), first, last)
    ]


def _meets_fit(application, min_fit: int) -> bool:
    return application.fit_at_apply is not None and application.fit_at_apply >= min_fit


def _vacancies_reviewed(data, first, last):
    return [v.id for v in data.vacancies if _inside(v.found_date, first, last)]


def _applications(data, first, last):
    return [a.id for a in _applications_between(data, first, last) if _meets_fit(a, data.plan.min_fit)]


def _contacts_identified(data, first, last):
    return [c.id for c in data.contacts if _inside(c.identified_on, first, last)]


def _messages_sent(data, first, last):
    return [m.id for m in data.messages if _inside(_sent_on(m), first, last)]


def _new_conversations(data, first, last):
    firsts = _first_day_per_contact(data.messages, _replied_on)
    return [contact for contact, (day, _) in firsts.items() if _inside(day, first, last)]


def _recruiters_approached(data, first, last):
    recruiters = {c.id for c in data.contacts if c.role_category == "specialized_recruiter"}
    firsts = _first_day_per_contact(data.messages, _sent_on)
    return [c for c, (day, _) in firsts.items() if c in recruiters and _inside(day, first, last)]


def _companies_researched(data, first, last):
    return [company.id for _, company in data.companies if _inside(company.last_researched_at, first, last)]


def _interviews(data, first, last):
    return [
        i.id for i in data.interviews
        if i.state != "cancelled" and i.scheduled_at
        and _inside(calendar.local_date(i.scheduled_at), first, last)
    ]


def _hour_logs(data, first, last):
    return [log.id for log in data.logs if _inside(log.date, first, last)]


_METRICS = {
    "vacancies_reviewed": _vacancies_reviewed,
    "applications": _applications,
    "contacts_identified": _contacts_identified,
    "messages_sent": _messages_sent,
    "new_conversations": _new_conversations,
    "recruiters_approached": _recruiters_approached,
    "companies_researched": _companies_researched,
    "interviews": _interviews,
    "hours": _hour_logs,
}


def measure(data: PlanData, metric: str, first: date, last: date):
    ids = _METRICS[metric](data, first, last)
    if metric == "hours":
        wanted = set(ids)
        return round(sum(log.minutes for log in data.logs if log.id in wanted) / 60, 2), ids
    return len(ids), ids


# ---------------------------------------------------------------------------
# Goals and completion
# ---------------------------------------------------------------------------
def goals_in_force(data: PlanData, week: date) -> list:
    """The goal of each (metric, scope) that applies to the week starting on `week`."""
    chosen: dict = {}
    for goal in data.goals:
        start = goal.from_week or date.min
        key = (goal.metric, goal.scope)
        if start <= week and (key not in chosen or start >= (chosen[key].from_week or date.min)):
            chosen[key] = goal
    order = {metric: index for index, metric in enumerate(GOAL_METRICS)}
    return sorted(chosen.values(), key=lambda g: (g.scope != "week", order[g.metric]))


def weeks_of(plan: SearchPlan) -> list:
    """(monday, last day) of every week of the plan."""
    today = calendar.today()
    first = plan.period_start or today
    return calendar.plan_weeks(first, plan.period_end or max(today, first))


def week_end(plan: SearchPlan, week: date) -> date:
    return dict(weeks_of(plan)).get(week, week + timedelta(days=6))


def week_of(plan: SearchPlan, day: date) -> date:
    """Monday of the plan week that holds `day`."""
    for monday, last in weeks_of(plan):
        if monday <= day <= last:
            return monday
    return calendar.monday_of(day)


def goal_results(data: PlanData, week: date) -> list:
    sunday = week_end(data.plan, week)
    results = []
    for goal in goals_in_force(data, week):
        first, last = week, sunday
        if goal.scope == "period":
            first = data.plan.period_start or week
            last = min(sunday, data.plan.period_end or sunday)
        actual, ids = measure(data, goal.metric, first, last)
        results.append({
            "goal_id": goal.id, "metric": goal.metric, "scope": goal.scope,
            "target": goal.target, "actual": actual, "ids": ids,
        })
    return results


def completion_of(results: list) -> Optional[int]:
    ratios = [min(r["actual"] / r["target"], 1) for r in results if r["scope"] == "week"]
    return round(100 * sum(ratios) / len(ratios)) if ratios else None


def elapsed_weeks(plan: SearchPlan) -> list:
    today = calendar.today()
    return [monday for monday, _ in weeks_of(plan) if monday <= today]


def _week_completion(data: PlanData, week: date) -> Optional[int]:
    closed = data.weeks.get(week)
    if closed is not None and closed.snapshot:
        return closed.snapshot.get("completion_percentage")
    return completion_of(goal_results(data, week))


def completion_over(data: PlanData) -> Optional[int]:
    if not any(g.scope == "week" for g in data.goals):
        return None
    values = [v for v in (_week_completion(data, w) for w in elapsed_weeks(data.plan)) if v is not None]
    return round(sum(values) / len(values)) if values else 0


async def plan_completion(db: AsyncSession, user_id: str, plan: SearchPlan) -> Optional[int]:
    """None when the plan has no weekly goals (plans older than spec 015 keep their value)."""
    stmt = select(PlanGoal.id).where(PlanGoal.plan_id == plan.id, PlanGoal.scope == "week").limit(1)
    if (await db.execute(stmt)).scalar_one_or_none() is None:
        return None
    return completion_over(await load(db, user_id, plan))


def application_warnings(application: Any, plan: Optional[SearchPlan]) -> list:
    """Marks, never blocks (RF-006)."""
    min_fit = plan.min_fit if plan else DEFAULT_MIN_FIT
    warnings = []
    if application.fit_at_apply is None:
        warnings.append("without_fit")
    elif application.fit_at_apply < min_fit:
        warnings.append("below_min_fit")
    if application.contact_at_apply is None and (plan is None or plan.require_contact):
        warnings.append("without_contact")
    return warnings


# ---------------------------------------------------------------------------
# Reports
# ---------------------------------------------------------------------------
def _plan_header(plan: SearchPlan) -> dict:
    return {
        "id": plan.id, "name": plan.name, "plan_status": plan.plan_status, "period_start": plan.period_start,
        "period_end": plan.period_end, "min_fit": plan.min_fit, "require_contact": plan.require_contact,
        "weekly_capacity_hours": plan.weekly_capacity_hours,
    }


def _agenda(data: PlanData, week: date) -> list:
    logs = {(log.block_id, log.date): log for log in data.logs}
    days = []
    for offset in range(7):
        day = week + timedelta(days=offset)
        blocks = []
        for block in sorted(data.blocks, key=lambda b: b.start_time):
            if block.weekday != offset:
                continue
            log = logs.get((block.id, day))
            blocks.append({
                "block_id": block.id, "start": block.start_time.strftime("%H:%M"),
                "end": block.end_time.strftime("%H:%M"), "activity": block.activity,
                "is_blocked": block.is_blocked, "log_id": log.id if log else None,
                "minutes": log.minutes if log else None,
            })
        days.append({"date": day, "weekday": offset, "blocks": blocks})
    return days


def _planned_hours(data: PlanData) -> float:
    return round(sum(
        calendar.minutes_between(b.start_time, b.end_time) for b in data.blocks if not b.is_blocked
    ) / 60, 2)


def _warnings(data: PlanData, week: date) -> list:
    sunday, today = week_end(data.plan, week), calendar.today()
    in_week = _applications_between(data, week, sunday)
    marks = {a.id: application_warnings(a, data.plan) for a in in_week}
    applied = {a.vacancy_id for a in data.applications}
    found = [
        ("below_min_fit", f"Postulaciones con compatibilidad menor a {data.plan.min_fit}: no cuentan para la meta",
         [i for i, m in marks.items() if "below_min_fit" in m]),
        ("without_fit", "Postulaciones sin compatibilidad: no cuentan para la meta",
         [i for i, m in marks.items() if "without_fit" in m]),
        ("without_contact", "Postulaciones sin contacto identificado",
         [i for i, m in marks.items() if "without_contact" in m]),
        ("vacancy_without_application", "Vacantes avanzadas sin postulación registrada",
         [v.id for v in data.vacancies if v.process_stage != "not_applied" and v.id not in applied]),
        ("message_without_state", "Mensajes sin estado claro: no cuentan hasta revisarlos",
         [m.id for m in data.messages if (m.direction or "out") == "out" and m.state is None]),
        ("follow_up_overdue", "Seguimientos vencidos",
         [f.id for f in data.follow_ups if f.done_at is None and f.due_on < today]),
    ]
    return [{"code": code, "message": message, "ids": ids} for code, message, ids in found if ids]


def _channels(data: PlanData) -> dict:
    return {
        "channels": [{"id": c.id, "name": c.name, "weekly_hours": c.weekly_hours} for c in data.channels],
        "channel_hours": sum(c.weekly_hours for c in data.channels),
    }


def _capacity_warning(data: PlanData) -> list:
    """Says so, never adjusts the hours."""
    capacity, total = data.plan.weekly_capacity_hours, _channels(data)["channel_hours"]
    if not capacity or total <= capacity:
        return []
    return [{
        "code": "channels_over_capacity",
        "message": f"Los canales suman {total} h a la semana: {total - capacity} h más que las {capacity} disponibles",
        "ids": [c.id for c in data.channels],
    }]


def week_report(data: PlanData, week: date) -> dict:
    sunday = week_end(data.plan, week)
    results = goal_results(data, week)
    record = data.weeks.get(week)
    counted = set(_applications(data, week, sunday))
    return {
        "plan": _plan_header(data.plan),
        "week": {
            "start": week, "end": sunday, "record_id": record.id if record else None,
            "closed_at": record.closed_at if record else None,
            "review": record.review if record else None,
            "adjustments": record.adjustments if record else None,
            "snapshot": record.snapshot if record else None,
        },
        "goals": results,
        "completion_percentage": completion_of(results),
        "applications_not_counted": [a.id for a in _applications_between(data, week, sunday) if a.id not in counted],
        "agenda": _agenda(data, week),
        "hours": {"logged": measure(data, "hours", week, sunday)[0], "planned": _planned_hours(data)},
        **_channels(data),
        "follow_ups": [
            {"id": f.id, "due_on": f.due_on, "action": f.action, "application_id": f.application_id,
             "contact_id": f.contact_id}
            for f in sorted(data.follow_ups, key=lambda f: f.due_on)
            if f.done_at is None and f.due_on <= sunday
        ],
        "drafts": [
            {"id": m.id, "contact_id": m.contact_id, "state": m.state}
            for m in data.messages if m.state in ("draft", "approved")
        ],
        "warnings": _warnings(data, week) + _capacity_warning(data),
    }


def _by_channel(data: PlanData, first: date, last: date) -> dict:
    channels: dict = {}
    interviewed = {i.application_id for i in data.interviews if i.state != "cancelled"}
    for application in _applications_between(data, first, last):
        row = channels.setdefault(
            application.channel or "sin_canal", {"applications": 0, "responses": 0, "interviews": 0}
        )
        row["applications"] += 1
        row["responses"] += application.id in data.replies
        row["interviews"] += application.id in interviewed
    return channels


# Columns of the week-by-week table.
TABLE_METRICS = (
    "vacancies_reviewed", "applications", "contacts_identified", "messages_sent", "companies_researched",
)


def _figures(data: PlanData, week: date, end: date, results: list, started: bool) -> dict:
    goals = {(r["metric"], r["scope"]): r for r in results}
    figures = {}
    for metric in TABLE_METRICS:
        weekly = goals.get((metric, "week"))
        goal = weekly or goals.get((metric, "period"))
        actual = None
        if started:
            actual = weekly["actual"] if weekly else measure(data, metric, week, end)[0]
        figures[metric] = {
            "target": goal["target"] if goal else None, "actual": actual,
            "scope": goal["scope"] if goal else None,
        }
    return figures


def _figures_total(weeks: list) -> dict:
    """Adds up the rows; a period goal is counted once, not once per week."""
    totals = {}
    for metric in TABLE_METRICS:
        rows = [week["figures"][metric] for week in weeks]
        targets = [r["target"] for r in rows if r["target"] is not None]
        scope = next((r["scope"] for r in reversed(rows) if r["scope"]), None)
        target = (targets[-1] if scope == "period" else sum(targets)) if targets else None
        totals[metric] = {
            "target": target, "actual": sum(r["actual"] or 0 for r in rows), "scope": scope,
        }
    return totals


def _summary_week(data: PlanData, week: date, end: date) -> dict:
    today = calendar.today()
    started = week <= today
    record = data.weeks.get(week)
    frozen = record.snapshot if record is not None and record.snapshot else None
    results = frozen["goals"] if frozen else goal_results(data, week)
    completion = frozen["completion_percentage"] if frozen else completion_of(results)
    return {
        "start": week,
        "end": end,
        "status": "future" if not started else "current" if today <= end else "past",
        "closed": frozen is not None,
        "completion_percentage": completion if started else None,
        "goals": {
            f"{r['metric']}:{r['scope']}": {"target": r["target"], "actual": r["actual"] if started else None}
            for r in results
        },
        "figures": _figures(data, week, end, results, started),
    }


def summary_report(data: PlanData) -> dict:
    weeks = [_summary_week(data, week, end) for week, end in weeks_of(data.plan)]
    today = calendar.today()
    first = data.plan.period_start or today
    last = data.plan.period_end or today
    return {
        "plan": _plan_header(data.plan),
        "completion_percentage": completion_over(data),
        "weeks": weeks,
        "figures_total": _figures_total(weeks),
        **_channels(data),
        "warnings": _capacity_warning(data),
        "totals": {metric: measure(data, metric, first, last)[0] for metric in GOAL_METRICS},
        "by_channel": _by_channel(data, first, last),
    }
