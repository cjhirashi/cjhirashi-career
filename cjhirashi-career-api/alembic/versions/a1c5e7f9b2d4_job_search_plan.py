"""Job-search plan with calculated progress (spec 015).

Additive: new tables and columns, nothing is dropped or renamed. Idempotent,
because `init_db` may already have created the new tables. The only changes to
existing data are (a) filling the columns added here and (b) cancelling extra
plans in progress, so each user keeps one (RF-001). `search_metrics_view` is
redefined with the same columns.

Revision ID: a1c5e7f9b2d4
Revises: fa0c1d2e3f40
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision: str = "a1c5e7f9b2d4"
down_revision: Union[str, None] = "fa0c1d2e3f40"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_METRICS = (
    "vacancies_reviewed", "applications", "contacts_identified", "messages_sent", "new_conversations",
    "recruiters_approached", "companies_researched", "interviews", "hours",
)
_STAGES = (
    "not_applied", "applied", "screening", "hr_interview", "technical_interview", "technical_test",
    "final_interview", "offer", "hiring_process", "hired", "rejected", "withdrawn", "no_response",
)


def _in(column: str, values) -> str:
    return f"{column} IN (" + ", ".join(f"'{v}'" for v in values) + ")"


def _fk(column: str, target: str, *, ondelete: str = "CASCADE", nullable: bool = False, **kw) -> sa.Column:
    return sa.Column(column, sa.String(20), sa.ForeignKey(target, ondelete=ondelete, **kw), nullable=nullable)


def _new_tables() -> dict:
    """table -> (prefix, columns and constraints, indexed columns)."""
    return {
        "plan_goals": ("plg", [
            _fk("plan_id", "search_plans.id"),
            sa.Column("metric", sa.String(40), nullable=False),
            sa.Column("scope", sa.String(10), nullable=False, server_default="week"),
            sa.Column("target", sa.Integer, nullable=False),
            sa.Column("from_week", sa.Date),
            sa.CheckConstraint(_in("metric", _METRICS), name="ck_plan_goals_metric"),
            sa.CheckConstraint(_in("scope", ("week", "period")), name="ck_plan_goals_scope"),
            sa.CheckConstraint("target > 0", name="ck_plan_goals_target"),
        ], ("plan_id",)),
        "plan_channels": ("pch", [
            _fk("plan_id", "search_plans.id"),
            sa.Column("name", sa.String(100), nullable=False),
            sa.Column("weekly_hours", sa.Integer, nullable=False),
            sa.Column("position", sa.Integer),
            sa.UniqueConstraint("plan_id", "name", name="uq_plan_channels_plan_name"),
            sa.CheckConstraint("weekly_hours >= 0", name="ck_plan_channels_hours"),
        ], ("plan_id",)),
        "plan_blocks": ("plb", [
            _fk("plan_id", "search_plans.id"),
            sa.Column("weekday", sa.Integer, nullable=False),
            sa.Column("start_time", sa.Time, nullable=False),
            sa.Column("end_time", sa.Time, nullable=False),
            sa.Column("activity", sa.String(100), nullable=False),
            sa.Column("is_blocked", sa.Boolean, nullable=False, server_default="false"),
            sa.CheckConstraint("weekday BETWEEN 0 AND 6", name="ck_plan_blocks_weekday"),
        ], ("plan_id",)),
        "plan_block_logs": ("pbl", [
            _fk("block_id", "plan_blocks.id"),
            sa.Column("date", sa.Date, nullable=False),
            sa.Column("minutes", sa.Integer, nullable=False),
            sa.UniqueConstraint("block_id", "date", name="uq_plan_block_logs_block_date"),
        ], ("block_id",)),
        "plan_companies": ("plc", [
            _fk("plan_id", "search_plans.id"),
            _fk("target_company_id", "target_companies.id"),
            sa.Column("priority", sa.Integer),
            sa.UniqueConstraint("plan_id", "target_company_id", name="uq_plan_companies_plan_company"),
        ], ("plan_id", "target_company_id")),
        "plan_weeks": ("plw", [
            _fk("plan_id", "search_plans.id"),
            sa.Column("week_start", sa.Date, nullable=False),
            sa.Column("review", sa.Text),
            sa.Column("adjustments", sa.Text),
            sa.Column("closed_at", sa.DateTime(timezone=True)),
            sa.Column("snapshot", JSONB),
            sa.UniqueConstraint("plan_id", "week_start", name="uq_plan_weeks_plan_week"),
        ], ("plan_id",)),
        "follow_ups": ("fup", [
            _fk("application_id", "applications.id", nullable=True),
            _fk("contact_id", "networking_contacts.id", nullable=True),
            sa.Column("due_on", sa.Date, nullable=False),
            sa.Column("action", sa.Text, nullable=False),
            sa.Column("done_at", sa.DateTime(timezone=True)),
            sa.CheckConstraint(
                "application_id IS NOT NULL OR contact_id IS NOT NULL", name="ck_follow_ups_target"
            ),
        ], ("application_id", "contact_id")),
    }


def _new_columns() -> dict:
    """table -> (columns, indexed columns)."""
    stamp = sa.DateTime(timezone=True)
    return {
        "search_plans": ([
            sa.Column("name", sa.String(255)),
            sa.Column("weekly_capacity_hours", sa.Integer),
            sa.Column("min_fit", sa.Integer, nullable=False, server_default="60"),
            sa.Column("require_contact", sa.Boolean, nullable=False, server_default="true"),
            sa.Column("strategy", sa.Text),
            _fk("replaces_plan_id", "search_plans.id", ondelete="SET NULL", nullable=True),
        ], ()),
        "vacancies": ([sa.Column("discard_reason", sa.Text)], ()),
        "applications": ([
            sa.Column("channel", sa.String(20)),
            _fk("market_segment_id", "market_segments.id", ondelete="SET NULL", nullable=True),
            sa.Column("fit_at_apply", sa.Integer),
            _fk("contact_at_apply", "networking_contacts.id", ondelete="SET NULL", nullable=True),
            sa.Column("stage", sa.String(30)),
            sa.Column("origin", sa.String(20), nullable=False, server_default="manual"),
        ], ("stage",)),
        "application_interactions": ([
            sa.Column("direction", sa.String(3)), sa.Column("kind", sa.String(20)),
        ], ("kind",)),
        "networking_contacts": ([
            _fk("target_company_id", "target_companies.id", ondelete="SET NULL", nullable=True,
                name="fk_networking_contacts_target_company"),
            sa.Column("identified_on", sa.Date),
        ], ("target_company_id", "identified_on")),
        "contact_interactions": ([
            sa.Column("direction", sa.String(3)),
            sa.Column("state", sa.String(20)),
            sa.Column("kind", sa.String(20)),
            sa.Column("sent_at", stamp),
            _fk("application_id", "applications.id", ondelete="SET NULL", nullable=True),
        ], ("state", "sent_at")),
        "interviews": ([sa.Column("state", sa.String(20))], ()),
    }


# Filled only when the column is added here: a later NULL means something.
_BACKFILLS = (
    ("applications", "stage", """
        UPDATE applications a SET stage = CASE WHEN v.process_stage = 'not_applied' THEN 'applied'
                                               ELSE v.process_stage END
        FROM vacancies v WHERE v.id = a.vacancy_id"""),
    ("applications", "fit_at_apply",
     "UPDATE applications a SET fit_at_apply = v.fit_percentage FROM vacancies v WHERE v.id = a.vacancy_id"),
    ("applications", "contact_at_apply", """
        UPDATE applications a SET contact_at_apply = COALESCE(a.recruiter_contact_id, v.contact_id)
        FROM vacancies v WHERE v.id = a.vacancy_id"""),
    ("networking_contacts", "identified_on",
     "UPDATE networking_contacts SET identified_on = (created_at AT TIME ZONE 'America/Mexico_City')::date"),
    ("interviews", "state", """
        UPDATE interviews SET state = CASE
            WHEN interview_result IN ('advanced', 'rejected', 'under_consideration') OR scheduled_at < now()
            THEN 'done' ELSE 'scheduled' END"""),
)

_VIEW = """
CREATE OR REPLACE VIEW search_metrics_view AS
SELECT
    a.user_id,
    date_trunc('week', a.applied_at AT TIME ZONE 'America/Mexico_City')::date AS week_start,
    COUNT(*) AS applications_sent,
    COUNT(*) FILTER (WHERE r.responded) AS responses_received,
    ROUND(100.0 * COUNT(*) FILTER (WHERE r.responded) / NULLIF(COUNT(*), 0), 2) AS response_rate_percentage,
    COALESCE(SUM(i.total), 0)::bigint AS interviews_scheduled,
    COUNT(*) FILTER (WHERE a.current_status = 'offer') AS offers,
    COUNT(*) FILTER (WHERE a.current_status = 'rejected') AS rejections
FROM applications a
CROSS JOIN LATERAL (
    SELECT COUNT(*) AS total FROM interviews iv
    WHERE iv.application_id = a.id AND iv.state IS DISTINCT FROM 'cancelled'
) i
CROSS JOIN LATERAL (
    SELECT i.total > 0 OR EXISTS (
        SELECT 1 FROM application_interactions ai WHERE ai.application_id = a.id AND ai.kind = 'human_reply'
    ) AS responded
) r
GROUP BY 1, 2
"""


def upgrade() -> None:
    bind = op.get_bind()
    tables = set(sa.inspect(bind).get_table_names())

    for table, (prefix, items, indexed) in _new_tables().items():
        op.execute(f"CREATE SEQUENCE IF NOT EXISTS {prefix}_id_seq START 1")
        if table not in tables:
            op.create_table(
                table,
                sa.Column("id", sa.String(20), primary_key=True),
                _fk("user_id", "users.id"),
                sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
                sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
                *items,
            )
        for column in ("id", "user_id", *indexed):
            op.execute(f"CREATE INDEX IF NOT EXISTS ix_{table}_{column} ON {table} ({column})")

    added = set()
    for table, (columns, indexed) in _new_columns().items():
        existing = {c["name"] for c in sa.inspect(bind).get_columns(table)}
        for column in columns:
            if column.name not in existing:
                op.add_column(table, column)
                added.add((table, column.name))
        for name in indexed:
            op.execute(f"CREATE INDEX IF NOT EXISTS ix_{table}_{name} ON {table} ({name})")

    for table, column, statement in _BACKFILLS:
        if (table, column) in added:
            # Keeps `updated_at`: filling a new column is not an edit of the record.
            op.execute(f"ALTER TABLE {table} DISABLE TRIGGER USER")
            op.execute(statement)
            op.execute(f"ALTER TABLE {table} ENABLE TRIGGER USER")

    if ("applications", "stage") in added:
        op.create_check_constraint("ck_applications_stage", "applications", _in("stage", _STAGES))

    op.execute("""
        UPDATE search_plans SET plan_status = 'cancelled'
        WHERE plan_status = 'in_progress' AND id NOT IN (
            SELECT DISTINCT ON (user_id) id FROM search_plans WHERE plan_status = 'in_progress'
            ORDER BY user_id, period_start DESC NULLS LAST, created_at DESC
        )""")
    op.execute(
        "CREATE UNIQUE INDEX IF NOT EXISTS uq_search_plans_one_active ON search_plans (user_id) "
        "WHERE plan_status = 'in_progress'"
    )
    op.execute(_VIEW)


def downgrade() -> None:
    raise NotImplementedError(
        "Aditiva: el código anterior funciona con este esquema. Para deshacer datos, restaurar el respaldo."
    )
