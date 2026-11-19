"""
Registro de las escrituras hechas con una API key de agente (spec 013).

Una fila por registro creado, modificado o borrado. No guarda valores del
cuerpo ni la key: solo quién (agente/key), qué (tabla e id), cómo (método y
ruta) y cuándo. Sin FK a `agent_api_keys`: el historial sobrevive a la key.
"""
from sqlalchemy import BigInteger, Column, DateTime, Index, Integer, String

from database import Base


class AgentWriteLog(Base):
    __tablename__ = "agent_write_log"

    id = Column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    occurred_at = Column(DateTime(timezone=True), nullable=False)
    owner_id = Column(String(20), nullable=False)
    agent_id = Column(String(32), nullable=True)
    key_id = Column(String(36), nullable=False)
    method = Column(String(8), nullable=False)
    request_path = Column(String(300), nullable=False)
    operation = Column(String(6), nullable=False)
    resource = Column(String(100), nullable=False)
    record_id = Column(String(100), nullable=True)

    __table_args__ = (
        Index("ix_agent_write_log_owner_agent_time", "owner_id", "agent_id", "occurred_at"),
        Index("ix_agent_write_log_resource_record", "resource", "record_id"),
    )
