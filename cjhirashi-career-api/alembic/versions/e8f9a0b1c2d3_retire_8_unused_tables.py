"""Retira 8 tablas sin uso de career_api

Elimina identity_reflections, differentiators, personal_profile,
operational_methodologies, career_reviews, role_gap_analysis, star_stories y
tags, con sus secuencias de ids prefijados (idr, dif, psp, opm, crv, rga, sts,
tag). Orden de Carlos, 2026-11-26. Ninguna otra tabla tiene FK hacia ellas
(comprobado en pg_constraint); role_gap_analysis y star_stories son las que
apuntan hacia fuera (target_roles, achievements), así que caen sin efecto.

Respaldo previo: pg_dump de las 8 tablas en
/mnt/disco2/cjhirashi-data/respaldos-career/career-api-retiro-8-tablas-20261126.sql

competencies.aligned_differentiator_ids se deja en la base como columna JSONB
huérfana (vacía; el modelo y el esquema ya no la usan): no se toca otra tabla.

Revision ID: e8f9a0b1c2d3
Revises: d7e8f9a0b1c2
Create Date: 2026-11-26
"""
from typing import Sequence, Union

from alembic import op

revision: str = "e8f9a0b1c2d3"
down_revision: Union[str, None] = "d7e8f9a0b1c2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_TABLES = (
    "role_gap_analysis",
    "star_stories",
    "career_reviews",
    "identity_reflections",
    "differentiators",
    "personal_profile",
    "operational_methodologies",
    "tags",
)
_SEQUENCES = (
    "rga_id_seq", "sts_id_seq", "crv_id_seq", "idr_id_seq",
    "dif_id_seq", "psp_id_seq", "opm_id_seq", "tag_id_seq",
)


def upgrade() -> None:
    for table in _TABLES:
        op.execute(f"DROP TABLE IF EXISTS {table}")
    for seq in _SEQUENCES:
        op.execute(f"DROP SEQUENCE IF EXISTS {seq}")


def downgrade() -> None:
    raise RuntimeError(
        "No reversible: las 8 tablas se retiraron a propósito. Restaura desde "
        "/mnt/disco2/cjhirashi-data/respaldos-career/career-api-retiro-8-tablas-20261126.sql"
    )
