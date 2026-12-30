"""
Job-search plan (spec 015): CRUD of its parts and the calculated reports.
`plan_id` accepts «active» for the plan in progress.
"""
from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.encoders import jsonable_encoder
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from middleware.auth import get_current_user
from models.search_plan import SearchPlan
from models.search_plan_parts import FollowUp, PlanBlock, PlanBlockLog, PlanChannel, PlanCompany, PlanGoal, PlanWeek
from models.user import User
from routes.career_common import build_crud_router
from schemas.career_plan import (
    FollowUpCreate, FollowUpResponse, FollowUpUpdate,
    PlanBlockCreate, PlanBlockLogCreate, PlanBlockLogResponse, PlanBlockLogUpdate, PlanBlockResponse, PlanBlockUpdate,
    PlanChannelCreate, PlanChannelResponse, PlanChannelUpdate,
    PlanCompanyCreate, PlanCompanyResponse, PlanCompanyUpdate,
    PlanGoalCreate, PlanGoalResponse, PlanGoalUpdate,
    PlanSummary, PlanWeekCreate, PlanWeekResponse, PlanWeekUpdate, WeekClose, WeekReport,
)
from services import plan_progress, search_calendar as calendar

router = APIRouter(prefix="/career", tags=["Career - Search plan"])

for _prefix, _model, _create, _update, _response, _name in (
    ("/plan-goals", PlanGoal, PlanGoalCreate, PlanGoalUpdate, PlanGoalResponse, "plan goal"),
    ("/plan-channels", PlanChannel, PlanChannelCreate, PlanChannelUpdate, PlanChannelResponse, "plan channel"),
    ("/plan-blocks", PlanBlock, PlanBlockCreate, PlanBlockUpdate, PlanBlockResponse, "agenda block"),
    ("/plan-block-logs", PlanBlockLog, PlanBlockLogCreate, PlanBlockLogUpdate, PlanBlockLogResponse, "block log"),
    ("/plan-companies", PlanCompany, PlanCompanyCreate, PlanCompanyUpdate, PlanCompanyResponse, "plan company"),
    ("/plan-weeks", PlanWeek, PlanWeekCreate, PlanWeekUpdate, PlanWeekResponse, "plan week"),
    ("/follow-ups", FollowUp, FollowUpCreate, FollowUpUpdate, FollowUpResponse, "follow-up"),
):
    router.include_router(build_crud_router(
        prefix=_prefix, tags=["Career - Search plan"], model=_model, create_schema=_create,
        update_schema=_update, response_schema=_response, entity_name=_name,
    ))


async def _plan_data(db: AsyncSession, user_id: str, plan_id: str) -> plan_progress.PlanData:
    if plan_id == "active":
        plan = await plan_progress.active_plan(db, user_id)
    else:
        plan = await db.get(SearchPlan, plan_id)
        if plan is not None and plan.user_id != user_id:
            plan = None
    if plan is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="search plan not found")
    return await plan_progress.load(db, user_id, plan)


@router.get("/search-plans/{plan_id}/week", response_model=WeekReport, summary="Progress of one week")
async def week(
    plan_id: str,
    start: Optional[date] = Query(None, description="Any day of the week; the current one if omitted"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    data = await _plan_data(db, current_user.id, plan_id)
    return plan_progress.week_report(data, plan_progress.week_of(data.plan, start or calendar.today()))


@router.get("/search-plans/{plan_id}/summary", response_model=PlanSummary, summary="Plan total and week by week")
async def summary(
    plan_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return plan_progress.summary_report(await _plan_data(db, current_user.id, plan_id))


@router.post(
    "/search-plans/{plan_id}/weeks/{start}/close",
    response_model=PlanWeekResponse,
    summary="Close a week: keeps a snapshot of its figures",
)
async def close_week(
    plan_id: str,
    start: date,
    body: Optional[WeekClose] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if start.weekday() != 0 or start > calendar.today():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="start debe ser un lunes ya comenzado"
        )
    data = await _plan_data(db, current_user.id, plan_id)
    record = data.weeks.get(start)
    if record is None:
        record = PlanWeek(user_id=current_user.id, plan_id=data.plan.id, week_start=start)
        db.add(record)
        data.weeks[start] = record
    elif record.closed_at is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="La semana ya está cerrada")
    for field, value in (body.model_dump(exclude_unset=True) if body else {}).items():
        setattr(record, field, value)
    results = plan_progress.goal_results(data, start)
    record.snapshot = jsonable_encoder({
        "goals": results,
        "completion_percentage": plan_progress.completion_of(results),
        "hours": plan_progress.week_report(data, start)["hours"],
    })
    record.closed_at = calendar.now()
    await db.commit()
    await db.refresh(record)
    return record
