"""
Credencial de larga vida de un agente de IA externo (spec 012).

Solo se guarda el hash SHA-256; el valor plano se devuelve una única vez en la
creación. Mismo diseño que las API keys de Synapse.
"""
import uuid

from sqlalchemy import Column, DateTime, ForeignKey, Index, String, text

from database import Base


class AgentApiKey(Base):
    __tablename__ = "agent_api_keys"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    owner_id = Column(String(20), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    label = Column(String(64), nullable=False)
    key_hash = Column(String(64), unique=True, index=True, nullable=False)
    agent_id = Column(String(32), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False)
    last_used_at = Column(DateTime(timezone=True), nullable=True)
    revoked_at = Column(DateTime(timezone=True), nullable=True)

    # El nombre es único por dueño solo entre keys vigentes: revocar libera el nombre (rotación).
    __table_args__ = (
        Index(
            "uq_agent_api_keys_owner_label_active",
            "owner_id",
            "label",
            unique=True,
            sqlite_where=text("revoked_at IS NULL"),
            postgresql_where=text("revoked_at IS NULL"),
        ),
    )
