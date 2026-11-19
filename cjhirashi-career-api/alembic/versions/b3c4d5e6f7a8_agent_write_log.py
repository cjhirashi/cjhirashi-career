"""Registro de escrituras por API key de agente (spec 013)

Revision ID: b3c4d5e6f7a8
Revises: a0c1d2e3f4b5
Create Date: 2026-11-19
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "b3c4d5e6f7a8"
down_revision: Union[str, None] = "a0c1d2e3f4b5"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "agent_write_log",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("occurred_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("owner_id", sa.String(length=20), nullable=False),
        sa.Column("agent_id", sa.String(length=32), nullable=True),
        sa.Column("key_id", sa.String(length=36), nullable=False),
        sa.Column("method", sa.String(length=8), nullable=False),
        sa.Column("request_path", sa.String(length=300), nullable=False),
        sa.Column("operation", sa.String(length=6), nullable=False),
        sa.Column("resource", sa.String(length=100), nullable=False),
        sa.Column("record_id", sa.String(length=100), nullable=True),
    )
    op.create_index("ix_agent_write_log_owner_agent_time", "agent_write_log", ["owner_id", "agent_id", "occurred_at"])
    op.create_index("ix_agent_write_log_resource_record", "agent_write_log", ["resource", "record_id"])


def downgrade() -> None:
    op.drop_index("ix_agent_write_log_resource_record", table_name="agent_write_log")
    op.drop_index("ix_agent_write_log_owner_agent_time", table_name="agent_write_log")
    op.drop_table("agent_write_log")
