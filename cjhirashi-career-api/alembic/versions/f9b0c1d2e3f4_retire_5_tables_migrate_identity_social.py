"""Retira 5 tablas; migra identity, linkedin_profile y github_profile al portal

Orden de Carlos, 2026-11-26.
- fit_scoring_factors y role_narratives se retiran sin migrar; se quita también
  interviews.narrative_used_id (interviews no tenía registros).
- identity -> portal_about: professional_tagline, bio_summary y
  unique_value_proposition pasan a columnas nuevas de portal_about (headline y
  bio_text de portal_about son otros textos y no se tocan).
- linkedin_profile.profile_url -> portal_contact.linkedin_url;
  github_profile.profile_url / username -> portal_contact.github_url /
  github_username.
Los datos se copian ANTES de los DROP. El resto de columnas de esas tablas
(about, readme_markdown, modality_priority, etc.) no se migra: queda en los
respaldos.

Respaldo previo (fuera del repo):
/mnt/disco2/cjhirashi-data/respaldos-career/career_db-pre-retiro2-20261126T213746Z.dump
/mnt/disco2/cjhirashi-data/respaldos-career/career-api-retiro-2-tablas-20261126.sql

Revision ID: f9b0c1d2e3f4
Revises: e8f9a0b1c2d3
Create Date: 2026-11-26
"""
from typing import Sequence, Union

from alembic import op

revision: str = "f9b0c1d2e3f4"
down_revision: Union[str, None] = "e8f9a0b1c2d3"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_TABLES = ("role_narratives", "fit_scoring_factors", "identity", "linkedin_profile", "github_profile")
_SEQUENCES = ("rna_id_seq", "fsf_id_seq", "idn_id_seq", "lnr_id_seq", "ghp_id_seq")


def upgrade() -> None:
    # 1. Columnas nuevas en los destinos.
    op.execute("ALTER TABLE portal_about ADD COLUMN IF NOT EXISTS professional_tagline VARCHAR(255)")
    op.execute("ALTER TABLE portal_about ADD COLUMN IF NOT EXISTS bio_summary TEXT")
    op.execute("ALTER TABLE portal_about ADD COLUMN IF NOT EXISTS unique_value_proposition TEXT")
    op.execute("ALTER TABLE portal_contact ADD COLUMN IF NOT EXISTS linkedin_url VARCHAR(500)")
    op.execute("ALTER TABLE portal_contact ADD COLUMN IF NOT EXISTS github_url VARCHAR(500)")
    op.execute("ALTER TABLE portal_contact ADD COLUMN IF NOT EXISTS github_username VARCHAR(255)")

    # 2. Copia de datos (solo donde ya existe la fila destino del mismo usuario).
    op.execute(
        """
        UPDATE portal_about a
           SET professional_tagline = i.professional_tagline,
               bio_summary = i.bio_summary,
               unique_value_proposition = i.unique_value_proposition
          FROM identity i
         WHERE i.user_id = a.user_id
        """
    )
    op.execute(
        "UPDATE portal_contact c SET linkedin_url = l.profile_url "
        "FROM linkedin_profile l WHERE l.user_id = c.user_id"
    )
    op.execute(
        "UPDATE portal_contact c SET github_url = g.profile_url, github_username = g.username "
        "FROM github_profile g WHERE g.user_id = c.user_id"
    )

    # 3. Retiros.
    op.execute("ALTER TABLE interviews DROP COLUMN IF EXISTS narrative_used_id")
    for table in _TABLES:
        op.execute(f"DROP TABLE IF EXISTS {table}")
    for seq in _SEQUENCES:
        op.execute(f"DROP SEQUENCE IF EXISTS {seq}")


def downgrade() -> None:
    raise RuntimeError(
        "No reversible: las 5 tablas se retiraron a propósito. Restaura desde "
        "/mnt/disco2/cjhirashi-data/respaldos-career/career_db-pre-retiro2-20261126T213746Z.dump"
    )
