"""
Trazabilidad por agente de las escrituras hechas con API key (spec 013).

`start_agent_write_audit` marca la sesión de la petición con quién escribe; el
listener `after_flush` inserta, en la misma transacción, una fila por registro
realmente creado, modificado o borrado. Falla cerrada: si no puede escribir el
log, la escritura falla (el contrato es «toda escritura por key queda registrada»).
"""
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import event, insert, inspect, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import Session

from models.agent_write_log import AgentWriteLog

_INFO_KEY = "agent_write_audit"
WRITE_METHODS = frozenset({"POST", "PUT", "PATCH", "DELETE"})


def start_agent_write_audit(
    db: AsyncSession,
    *,
    owner_id: str,
    key_id: str,
    agent_id: Optional[str],
    method: str,
    path: str,
) -> None:
    if method not in WRITE_METHODS:
        return
    db.sync_session.info[_INFO_KEY] = {
        "owner_id": owner_id,
        "key_id": key_id,
        "agent_id": agent_id,
        "method": method,
        "path": path[:300],
        "seen": set(),
    }


def _record_id(mapper, obj) -> Optional[str]:
    parts = mapper.primary_key_from_instance(obj)
    if any(p is None for p in parts):
        return None
    return ",".join(str(p) for p in parts)[:100]


@event.listens_for(Session, "after_flush")
def _log_agent_writes(session: Session, flush_context) -> None:
    ctx = session.info.get(_INFO_KEY)
    if ctx is None:
        return
    changes = (
        ("create", list(session.new)),
        ("update", [o for o in session.dirty if session.is_modified(o, include_collections=False)]),
        ("delete", list(session.deleted)),
    )
    now = datetime.now(timezone.utc)
    rows = []
    for operation, objs in changes:
        for obj in objs:
            mapper = inspect(obj).mapper
            resource = mapper.local_table.name[:100]
            record_id = _record_id(mapper, obj)
            marker = (operation, resource, record_id)
            if marker in ctx["seen"]:
                continue
            ctx["seen"].add(marker)
            rows.append({
                "occurred_at": now,
                "owner_id": ctx["owner_id"],
                "agent_id": ctx["agent_id"],
                "key_id": ctx["key_id"],
                "method": ctx["method"],
                "request_path": ctx["path"],
                "operation": operation,
                "resource": resource,
                "record_id": record_id,
            })
    if rows:
        session.connection().execute(insert(AgentWriteLog.__table__), rows)


class AgentWriteAuditService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def list(
        self,
        owner_id: str,
        *,
        agent_id: Optional[str] = None,
        key_id: Optional[str] = None,
        resource: Optional[str] = None,
        record_id: Optional[str] = None,
        operation: Optional[str] = None,
        since: Optional[datetime] = None,
        skip: int = 0,
        limit: int = 50,
    ) -> list[AgentWriteLog]:
        stmt = select(AgentWriteLog).where(AgentWriteLog.owner_id == owner_id)
        for column, value in (
            (AgentWriteLog.agent_id, agent_id),
            (AgentWriteLog.key_id, key_id),
            (AgentWriteLog.resource, resource),
            (AgentWriteLog.record_id, record_id),
            (AgentWriteLog.operation, operation),
        ):
            if value is not None:
                stmt = stmt.where(column == value)
        if since is not None:
            stmt = stmt.where(AgentWriteLog.occurred_at >= since)
        stmt = stmt.order_by(AgentWriteLog.occurred_at.desc(), AgentWriteLog.id.desc()).offset(skip).limit(limit)
        return list((await self.db.execute(stmt)).scalars().all())
