"""cv_versions y cover_letter_versions pasan a solo analítica

Quita el contenido que alimentaba los PDF (content, body_content,
file_upload_id, length_pages). Conserva todos los registros y sus vínculos.
El contenido vive en la bóveda Carrera de Synapse (orden de Carlos, 2026-11-26).

Revision ID: d7e8f9a0b1c2
Revises: b3c4d5e6f7a8
Create Date: 2026-11-26
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "d7e8f9a0b1c2"
down_revision: Union[str, None] = "b3c4d5e6f7a8"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("ALTER TABLE cv_versions DROP COLUMN IF EXISTS content")
    op.execute("ALTER TABLE cv_versions DROP COLUMN IF EXISTS file_upload_id")
    op.execute("ALTER TABLE cv_versions DROP COLUMN IF EXISTS length_pages")
    op.execute("ALTER TABLE cover_letter_versions DROP COLUMN IF EXISTS body_content")
    op.execute("ALTER TABLE cover_letter_versions DROP COLUMN IF EXISTS file_upload_id")


def downgrade() -> None:
    # Solo restaura las columnas vacías; el contenido no se conserva.
    op.add_column("cv_versions", sa.Column("content", sa.Text(), nullable=True))
    op.add_column("cv_versions", sa.Column("file_upload_id", sa.String(length=20), nullable=True))
    op.add_column("cv_versions", sa.Column("length_pages", sa.Integer(), nullable=True))
    op.add_column("cover_letter_versions", sa.Column("body_content", sa.Text(), nullable=True))
    op.add_column("cover_letter_versions", sa.Column("file_upload_id", sa.String(length=20), nullable=True))
