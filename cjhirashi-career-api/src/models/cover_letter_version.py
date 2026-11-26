"""
CoverLetterVersion Model - Versioned cover letters tailored to target roles/vacancies.
Career domain (v2) - Búsqueda.
"""
from sqlalchemy import Column, String, Text, DateTime, ForeignKey, CheckConstraint
from sqlalchemy.sql import func
from database import Base


from services.id_generator import register_id_listener


class CoverLetterVersion(Base):
    """
    Registro de analítica de una carta de presentación.

    Desde 2026-11-26 la carta vive solo en la bóveda Carrera de Synapse: esta
    tabla ya no guarda su texto (`body_content`) ni archivo PDF
    (`file_upload_id`); solo vínculos, estado y fechas.
    """

    __tablename__ = "cover_letter_versions"
    __table_args__ = (CheckConstraint("status IN ('draft', 'approved', 'final')"),)

    # --- Identificación (id prefijado + user_id para aislamiento) ---
    id = Column(String(20), primary_key=True, index=True)
    user_id = Column(String(20), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    # --- Campos de negocio ---
    target_role_id = Column(String(20), ForeignKey("target_roles.id", ondelete="SET NULL"), nullable=True)
    target_vacancy_id = Column(String(20), ForeignKey("vacancies.id", ondelete="SET NULL"), nullable=True)

    title = Column(String(255), nullable=False)
    status = Column(String(30), default="draft", nullable=True, index=True)

    notes = Column(Text, nullable=True)


    # --- Auditoría temporal ---
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

    def __repr__(self):
        return f"<CoverLetterVersion(id={self.id}, title='{self.title}')>"

register_id_listener(CoverLetterVersion, "clv")
