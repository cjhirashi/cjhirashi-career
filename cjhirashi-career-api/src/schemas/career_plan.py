"""Schemas of the job-search plan (spec 015): its parts and its calculated reports."""
import datetime as dt
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict, Field

from services.search_catalog import GoalMetric, GoalScope


class _Stored(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    created_at: dt.datetime
    updated_at: dt.datetime


class PlanGoalCreate(BaseModel):
    plan_id: str
    metric: GoalMetric
    scope: GoalScope = "week"
    target: int = Field(..., gt=0)
    from_week: Optional[dt.date] = None


class PlanGoalUpdate(BaseModel):
    metric: Optional[GoalMetric] = None
    scope: Optional[GoalScope] = None
    target: Optional[int] = Field(None, gt=0)
    from_week: Optional[dt.date] = None


class PlanGoalResponse(PlanGoalCreate, _Stored):
    pass


class PlanChannelCreate(BaseModel):
    plan_id: str
    name: str = Field(..., min_length=1, max_length=100)
    weekly_hours: int = Field(..., ge=0, le=168)
    position: Optional[int] = None


class PlanChannelUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    weekly_hours: Optional[int] = Field(None, ge=0, le=168)
    position: Optional[int] = None


class PlanChannelResponse(PlanChannelCreate, _Stored):
    pass


class PlanBlockCreate(BaseModel):
    plan_id: str
    weekday: int = Field(..., ge=0, le=6, description="0 = lunes")
    start_time: dt.time
    end_time: dt.time
    activity: str = Field(..., max_length=100)
    is_blocked: bool = False


class PlanBlockUpdate(BaseModel):
    weekday: Optional[int] = Field(None, ge=0, le=6)
    start_time: Optional[dt.time] = None
    end_time: Optional[dt.time] = None
    activity: Optional[str] = Field(None, max_length=100)
    is_blocked: Optional[bool] = None


class PlanBlockResponse(PlanBlockCreate, _Stored):
    pass


class PlanBlockLogCreate(BaseModel):
    block_id: str
    date: Optional[dt.date] = Field(None, description="Hoy (CDMX) si se omite")
    minutes: Optional[int] = Field(None, gt=0, le=1440, description="La duración del bloque si se omite")


class PlanBlockLogUpdate(BaseModel):
    date: Optional[dt.date] = None
    minutes: Optional[int] = Field(None, gt=0, le=1440)


class PlanBlockLogResponse(PlanBlockLogCreate, _Stored):
    pass


class PlanCompanyCreate(BaseModel):
    plan_id: str
    target_company_id: str
    priority: Optional[int] = None


class PlanCompanyUpdate(BaseModel):
    priority: Optional[int] = None


class PlanCompanyResponse(PlanCompanyCreate, _Stored):
    pass


class PlanWeekCreate(BaseModel):
    plan_id: str
    week_start: dt.date
    review: Optional[str] = None
    adjustments: Optional[str] = None


class PlanWeekUpdate(BaseModel):
    review: Optional[str] = None
    adjustments: Optional[str] = None


class PlanWeekResponse(PlanWeekCreate, _Stored):
    closed_at: Optional[dt.datetime] = None
    snapshot: Optional[Dict[str, Any]] = None


class FollowUpCreate(BaseModel):
    application_id: Optional[str] = None
    contact_id: Optional[str] = None
    due_on: dt.date
    action: str
    done_at: Optional[dt.datetime] = None


class FollowUpUpdate(BaseModel):
    due_on: Optional[dt.date] = None
    action: Optional[str] = None
    done_at: Optional[dt.datetime] = None


class FollowUpResponse(FollowUpCreate, _Stored):
    pass


# ---------------------------------------------------------------------------
# Calculated reports
# ---------------------------------------------------------------------------
class PlanHeader(BaseModel):
    id: str
    name: Optional[str]
    plan_status: Optional[str]
    period_start: Optional[dt.date]
    period_end: Optional[dt.date]
    min_fit: int
    require_contact: bool
    weekly_capacity_hours: Optional[int]


class GoalResult(BaseModel):
    goal_id: str
    metric: GoalMetric
    scope: GoalScope
    target: int
    actual: float
    ids: List[str]


class Warning_(BaseModel):
    code: str
    message: str
    ids: List[str]


class ChannelHours(BaseModel):
    id: str
    name: str
    weekly_hours: int


class Figure(BaseModel):
    target: Optional[int]
    actual: Optional[float] = Field(None, description="Nulo en las semanas que aún no empiezan")
    scope: Optional[GoalScope] = Field(None, description="period: la meta es de todo el plan, no de la semana")


class SummaryWeek(BaseModel):
    start: dt.date
    end: dt.date
    status: str = Field(..., description="past, current o future")
    closed: bool
    completion_percentage: Optional[int]
    goals: Dict[str, Dict[str, Optional[float]]]
    figures: Dict[str, Figure]


class WeekReport(BaseModel):
    plan: PlanHeader
    week: Dict[str, Any]
    goals: List[GoalResult]
    completion_percentage: Optional[int]
    applications_not_counted: List[str]
    agenda: List[Dict[str, Any]]
    hours: Dict[str, float]
    channels: List[ChannelHours]
    channel_hours: int
    follow_ups: List[Dict[str, Any]]
    drafts: List[Dict[str, Any]]
    warnings: List[Warning_]


class PlanSummary(BaseModel):
    plan: PlanHeader
    completion_percentage: Optional[int]
    weeks: List[SummaryWeek]
    figures_total: Dict[str, Figure]
    channels: List[ChannelHours]
    channel_hours: int
    warnings: List[Warning_]
    totals: Dict[str, float]
    by_channel: Dict[str, Dict[str, int]]


class WeekClose(BaseModel):
    review: Optional[str] = None
    adjustments: Optional[str] = None
