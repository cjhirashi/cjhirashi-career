"""
Application Model - Job applications submitted for a vacancy.
Career domain (v2) - Búsqueda.
"""
from sqlalchemy import Column, Integer, Text, String, DateTime, ForeignKey, CheckConstraint
from sqlalchemy.sql import func
from database import Base
from services.vacancy_stage import PROCESS_STAGES
from services.search_catalog import sql_in


from services.id_generator import register_id_listener


class Application(Base):
    """A concrete application submitted for a vacancy."""

    __tablename__ = "applications"
    __table_args__ = (
        CheckConstraint(
            "current_status IN ('applied', 'in_process', 'offer', 'rejected', 'archived')"
        ),
        CheckConstraint(sql_in("stage", PROCESS_STAGES), name="ck_applications_stage"),
        CheckConstraint(
            "final_result IN ('offer_accepted', 'offer_rejected', 'rejected', 'negotiating')"
        ),
    )

    # --- Identificación (id prefijado + user_id para aislamiento) ---
    id = Column(String(20), primary_key=True, index=True)
    user_id = Column(String(20), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    # --- Campos de negocio ---
    vacancy_id = Column(String(20), ForeignKey("vacancies.id", ondelete="CASCADE"), nullable=False, index=True)
    cv_version_id = Column(String(20), ForeignKey("cv_versions.id", ondelete="SET NULL"), nullable=True)
    cover_letter_version_id = Column(String(20), ForeignKey("cover_letter_versions.id", ondelete="SET NULL"), nullable=True
    )
    recruiter_contact_id = Column(String(20), ForeignKey("networking_contacts.id", ondelete="SET NULL"), nullable=True
    )

    applied_at = Column(DateTime(timezone=True), nullable=True)
    current_status = Column(String(30), default="applied", nullable=True, index=True)
    final_result = Column(String(30), nullable=True)

    notes = Column(Text, nullable=True)

    # --- Plan con avance calculado (spec 015) ---
    channel = Column(String(20), nullable=True)
    market_segment_id = Column(String(20), ForeignKey("market_segments.id", ondelete="SET NULL"), nullable=True)
    # Foto al postular: compatibilidad y contacto que había en ese momento.
    fit_at_apply = Column(Integer, nullable=True)
    contact_at_apply = Column(String(20), ForeignKey("networking_contacts.id", ondelete="SET NULL"), nullable=True)
    # Etapa canónica; `vacancies.process_stage` la refleja.
    stage = Column(String(30), nullable=True, index=True)
    origin = Column(String(20), nullable=False, default="manual", server_default="manual")

    # --- Auditoría temporal ---
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

    def __repr__(self):
        return f"<Application(id={self.id}, vacancy_id={self.vacancy_id}, status='{self.current_status}')>"

register_id_listener(Application, "apl")
