"""
Parts of a job-search plan (spec 015): goals, channels, weekly agenda, logged hours,
target companies, weekly reviews and follow-ups.
"""
from sqlalchemy import (
    Boolean, CheckConstraint, Column, Date, DateTime, ForeignKey, Integer, String, Text, Time, UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.sql import func

from database import Base
from services.id_generator import register_id_listener
from services.search_catalog import GOAL_METRICS, GOAL_SCOPES, sql_in


class _Owned:
    """Columns shared by every career table."""

    id = Column(String(20), primary_key=True, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)


def _fk(target: str, *, ondelete: str = "CASCADE", nullable: bool = False) -> Column:
    return Column(String(20), ForeignKey(target, ondelete=ondelete), nullable=nullable, index=True)


class PlanGoal(_Owned, Base):
    """A target for one metric, per week or for the whole period."""

    __tablename__ = "plan_goals"
    __table_args__ = (
        CheckConstraint(sql_in("metric", GOAL_METRICS), name="ck_plan_goals_metric"),
        CheckConstraint(sql_in("scope", GOAL_SCOPES), name="ck_plan_goals_scope"),
        CheckConstraint("target > 0", name="ck_plan_goals_target"),
    )

    user_id = _fk("users.id")
    plan_id = _fk("search_plans.id")
    metric = Column(String(40), nullable=False)
    scope = Column(String(10), nullable=False, default="week", server_default="week")
    target = Column(Integer, nullable=False)
    # Monday from which this goal applies; NULL = since the start of the plan.
    from_week = Column(Date, nullable=True)


class PlanChannel(_Owned, Base):
    """A channel of the plan and the weekly hours it takes."""

    __tablename__ = "plan_channels"
    __table_args__ = (
        UniqueConstraint("plan_id", "name", name="uq_plan_channels_plan_name"),
        CheckConstraint("weekly_hours >= 0", name="ck_plan_channels_hours"),
    )

    user_id = _fk("users.id")
    plan_id = _fk("search_plans.id")
    name = Column(String(100), nullable=False)
    weekly_hours = Column(Integer, nullable=False)
    position = Column(Integer, nullable=True)


class PlanBlock(_Owned, Base):
    """A recurring block of the weekly agenda (weekday 0 = Monday)."""

    __tablename__ = "plan_blocks"
    __table_args__ = (CheckConstraint("weekday BETWEEN 0 AND 6", name="ck_plan_blocks_weekday"),)

    user_id = _fk("users.id")
    plan_id = _fk("search_plans.id")
    weekday = Column(Integer, nullable=False)
    start_time = Column(Time, nullable=False)
    end_time = Column(Time, nullable=False)
    activity = Column(String(100), nullable=False)
    is_blocked = Column(Boolean, nullable=False, default=False, server_default="false")


class PlanBlockLog(_Owned, Base):
    """One «Hecho» on a block on a given day; hours come from here."""

    __tablename__ = "plan_block_logs"
    __table_args__ = (UniqueConstraint("block_id", "date", name="uq_plan_block_logs_block_date"),)

    user_id = _fk("users.id")
    block_id = _fk("plan_blocks.id")
    date = Column(Date, nullable=False)
    minutes = Column(Integer, nullable=False)


class PlanCompany(_Owned, Base):
    """A target company included in the plan."""

    __tablename__ = "plan_companies"
    __table_args__ = (UniqueConstraint("plan_id", "target_company_id", name="uq_plan_companies_plan_company"),)

    user_id = _fk("users.id")
    plan_id = _fk("search_plans.id")
    target_company_id = _fk("target_companies.id")
    priority = Column(Integer, nullable=True)


class PlanWeek(_Owned, Base):
    """Weekly review. `snapshot` and `closed_at` are written only by the system."""

    __tablename__ = "plan_weeks"
    __table_args__ = (UniqueConstraint("plan_id", "week_start", name="uq_plan_weeks_plan_week"),)

    user_id = _fk("users.id")
    plan_id = _fk("search_plans.id")
    week_start = Column(Date, nullable=False)
    review = Column(Text, nullable=True)
    adjustments = Column(Text, nullable=True)
    closed_at = Column(DateTime(timezone=True), nullable=True)
    snapshot = Column(JSONB, nullable=True)


class FollowUp(_Owned, Base):
    """A dated follow-up on an application or a contact."""

    __tablename__ = "follow_ups"
    __table_args__ = (
        CheckConstraint("application_id IS NOT NULL OR contact_id IS NOT NULL", name="ck_follow_ups_target"),
    )

    user_id = _fk("users.id")
    application_id = _fk("applications.id", nullable=True)
    contact_id = _fk("networking_contacts.id", nullable=True)
    due_on = Column(Date, nullable=False)
    action = Column(Text, nullable=False)
    done_at = Column(DateTime(timezone=True), nullable=True)


for _model, _prefix in (
    (PlanGoal, "plg"), (PlanChannel, "pch"), (PlanBlock, "plb"), (PlanBlockLog, "pbl"),
    (PlanCompany, "plc"), (PlanWeek, "plw"), (FollowUp, "fup"),
):
    register_id_listener(_model, _prefix)
