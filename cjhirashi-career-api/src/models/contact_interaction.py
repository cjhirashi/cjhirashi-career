"""
ContactInteraction Model - Communication log with a networking contact.
Career domain (v2) - Búsqueda.
"""
from sqlalchemy import Column, Integer, String, Text, Boolean, DateTime, ForeignKey
from sqlalchemy.sql import func
from database import Base


from services.id_generator import register_id_listener


class ContactInteraction(Base):
    """An interaction with a networking contact, optionally tied to an opportunity."""

    __tablename__ = "contact_interactions"

    # --- Identificación (id prefijado + user_id para aislamiento) ---
    id = Column(String(20), primary_key=True, index=True)
    user_id = Column(String(20), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    # --- Campos de negocio ---
    contact_id = Column(String(20), ForeignKey("networking_contacts.id", ondelete="CASCADE"), nullable=False, index=True
    )
    related_vacancy_id = Column(String(20), ForeignKey("vacancies.id", ondelete="SET NULL"), nullable=True)

    interaction_at = Column(DateTime(timezone=True), nullable=True)
    channel = Column(String(50), nullable=True)
    content_sent = Column(Text, nullable=True)
    response_received = Column(Text, nullable=True)
    status = Column(String(50), nullable=True)
    generated_opportunity = Column(Boolean, default=False, nullable=True)

    notes = Column(Text, nullable=True)

    # --- Mensajes con estado (spec 015): solo cuenta lo enviado ---
    direction = Column(String(3), nullable=True)
    state = Column(String(20), nullable=True, index=True)
    kind = Column(String(20), nullable=True)
    sent_at = Column(DateTime(timezone=True), nullable=True, index=True)
    application_id = Column(String(20), ForeignKey("applications.id", ondelete="SET NULL"), nullable=True)


    # --- Auditoría temporal ---
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

    def __repr__(self):
        return f"<ContactInteraction(id={self.id}, contact_id={self.contact_id})>"

register_id_listener(ContactInteraction, "cni")
