"""
Dominio de las API keys de agentes externos (spec 012).

Prefijo reconocible + 256 bits de entropía; en reposo solo el hash SHA-256
(secreto de alta entropía: permite el lookup indexado por hash).
"""
import hashlib
import logging
import re
import secrets
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from models.agent_api_key import AgentApiKey
from models.user import User

logger = logging.getLogger(__name__)

API_KEY_PREFIX = "cjc_ak_"
_API_KEY_BODY = re.compile(r"[A-Za-z0-9_-]{43}")


class AgentKeyLabelTaken(Exception):
    """Ya hay una key vigente del dueño con ese nombre."""


class AgentKeyNotFound(Exception):
    """La key no existe o es de otro dueño."""


def generate_api_key() -> str:
    return API_KEY_PREFIX + secrets.token_urlsafe(32)


def hash_api_key(raw: str) -> str:
    return hashlib.sha256(raw.encode()).hexdigest()


def has_api_key_prefix(raw: str) -> bool:
    return raw.startswith(API_KEY_PREFIX)


def is_well_formed_api_key(raw: str) -> bool:
    """Rechazo barato previo a la base de datos."""
    return has_api_key_prefix(raw) and bool(_API_KEY_BODY.fullmatch(raw[len(API_KEY_PREFIX):]))


class AgentKeyService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create(self, owner_id: str, label: str, agent_id: Optional[str]) -> tuple[AgentApiKey, str]:
        """Genera y guarda una key; devuelve el valor plano, que no se persiste."""
        existing = await self.db.execute(
            select(AgentApiKey.id).where(
                AgentApiKey.owner_id == owner_id,
                AgentApiKey.label == label,
                AgentApiKey.revoked_at.is_(None),
            )
        )
        if existing.first() is not None:
            raise AgentKeyLabelTaken()
        raw = generate_api_key()
        key = AgentApiKey(
            owner_id=owner_id,
            label=label,
            agent_id=agent_id,
            key_hash=hash_api_key(raw),
            created_at=datetime.now(timezone.utc),
        )
        self.db.add(key)
        try:
            await self.db.flush()
        except IntegrityError as exc:
            await self.db.rollback()
            raise AgentKeyLabelTaken() from exc
        return key, raw

    async def list(self, owner_id: str) -> list[AgentApiKey]:
        result = await self.db.execute(
            select(AgentApiKey).where(AgentApiKey.owner_id == owner_id).order_by(AgentApiKey.created_at)
        )
        return list(result.scalars().all())

    async def update_agent(self, owner_id: str, key_id: str, agent_id: Optional[str]) -> AgentApiKey:
        key = await self._get_owned(owner_id, key_id)
        if key is None or key.revoked_at is not None:
            raise AgentKeyNotFound()
        key.agent_id = agent_id
        await self.db.flush()
        return key

    async def revoke(self, owner_id: str, key_id: str) -> None:
        key = await self._get_owned(owner_id, key_id)
        if key is None:
            raise AgentKeyNotFound()
        if key.revoked_at is None:
            key.revoked_at = datetime.now(timezone.utc)
            await self.db.flush()

    async def resolve(self, raw: str) -> Optional[User]:
        """El dueño activo de la key vigente `raw`, o `None` si no debe autenticar."""
        found = await self.authenticate(raw)
        return found[1] if found else None

    async def authenticate(self, raw: str) -> Optional[tuple[AgentApiKey, User]]:
        """La key vigente `raw` con su dueño activo, o `None` si no debe autenticar."""
        if not is_well_formed_api_key(raw):
            return None
        result = await self.db.execute(
            select(AgentApiKey, User)
            .join(User, User.id == AgentApiKey.owner_id)
            .where(AgentApiKey.key_hash == hash_api_key(raw), AgentApiKey.revoked_at.is_(None))
        )
        row = result.first()
        if row is None or not row[1].is_active:
            return None
        await self._touch(row[0].id)
        return row[0], row[1]

    async def _get_owned(self, owner_id: str, key_id: str) -> Optional[AgentApiKey]:
        result = await self.db.execute(
            select(AgentApiKey).where(AgentApiKey.id == key_id, AgentApiKey.owner_id == owner_id)
        )
        return result.scalar_one_or_none()

    async def _touch(self, key_id: str) -> None:
        """`last_used_at` es de mejor esfuerzo: si falla no tumba la petición."""
        try:
            async with self.db.begin_nested():
                await self.db.execute(
                    update(AgentApiKey).where(AgentApiKey.id == key_id).values(last_used_at=datetime.now(timezone.utc))
                )
        except Exception:
            logger.warning("last_used_at update failed for agent key %s", key_id)
