"""Retira portal_about.headline y portal_about.bio_text

Orden de Carlos, 2026-11-26. Eran textos anteriores a la migración de identity
(otro texto, sin uso en el portal público: /public/about lee professional_tagline,
bio_summary y unique_value_proposition). No se toca ninguna otra tabla.

Respaldo previo (fuera del repo, ignorado por git):
/mnt/disco2/cjhirashi-data/proyectos/cjhirashi-career/respaldos/portal_about-pre-retiro-headline-bio_text-20261126.sql

Revision ID: fa0c1d2e3f40
Revises: f9b0c1d2e3f4
Create Date: 2026-11-26
"""
from typing import Sequence, Union

from alembic import op

revision: str = "fa0c1d2e3f40"
down_revision: Union[str, None] = "f9b0c1d2e3f4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("ALTER TABLE portal_about DROP COLUMN IF EXISTS headline")
    op.execute("ALTER TABLE portal_about DROP COLUMN IF EXISTS bio_text")


def downgrade() -> None:
    raise RuntimeError(
        "No reversible: los textos se retiraron a propósito. Restaura desde "
        "/mnt/disco2/cjhirashi-data/proyectos/cjhirashi-career/respaldos/"
        "portal_about-pre-retiro-headline-bio_text-20261126.sql"
    )
