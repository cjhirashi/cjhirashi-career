"""API keys de agentes externos (spec 012)

Revision ID: a0c1d2e3f4b5
Revises: 9e5a3b7d2c04
Create Date: 2026-11-19
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "a0c1d2e3f4b5"
down_revision: Union[str, None] = "9e5a3b7d2c04"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "agent_api_keys",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("owner_id", sa.String(length=20), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("label", sa.String(length=64), nullable=False),
        sa.Column("key_hash", sa.String(length=64), nullable=False),
        sa.Column("agent_id", sa.String(length=32), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("last_used_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_agent_api_keys_owner_id", "agent_api_keys", ["owner_id"])
    op.create_index("ix_agent_api_keys_key_hash", "agent_api_keys", ["key_hash"], unique=True)
    op.create_index(
        "uq_agent_api_keys_owner_label_active",
        "agent_api_keys",
        ["owner_id", "label"],
        unique=True,
        postgresql_where=sa.text("revoked_at IS NULL"),
    )


def downgrade() -> None:
    op.drop_index("uq_agent_api_keys_owner_label_active", table_name="agent_api_keys")
    op.drop_index("ix_agent_api_keys_key_hash", table_name="agent_api_keys")
    op.drop_index("ix_agent_api_keys_owner_id", table_name="agent_api_keys")
    op.drop_table("agent_api_keys")
