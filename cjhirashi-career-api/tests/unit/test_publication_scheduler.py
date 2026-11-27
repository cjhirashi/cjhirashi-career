"""Publicación automática de posts programados. Necesita Postgres desechable (TEST_DATABASE_URL)."""
import os
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

import services.publication_scheduler as scheduler
from database import Base
from models.publication import Publication
from models.user import User
from services.id_generator import TABLE_PREFIXES

pytestmark = pytest.mark.skipif(
    not os.environ.get("TEST_DATABASE_URL"),
    reason="necesita Postgres desechable: exporta TEST_DATABASE_URL=postgresql+asyncpg://…/<db_desechable>",
)


@pytest.fixture
async def maker(monkeypatch):
    engine = create_async_engine(os.environ["TEST_DATABASE_URL"])
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
        for prefix in TABLE_PREFIXES.values():
            await conn.execute(text(f"CREATE SEQUENCE IF NOT EXISTS {prefix}_id_seq START 1"))
    m = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    monkeypatch.setattr(scheduler, "AsyncSessionLocal", m)
    async with m() as s:
        s.add(User(id="usr-1", username="carlos", email="c@x.com", password_hash="x", is_active=True))
        await s.commit()
    yield m
    await engine.dispose()


async def _add(m, pub_id, status, published_at):
    async with m() as s:
        s.add(Publication(id=pub_id, user_id="usr-1", title=pub_id, status=status, published_at=published_at))
        await s.commit()


async def _status(m, pub_id):
    async with m() as s:
        return (await s.execute(select(Publication.status).where(Publication.id == pub_id))).scalar_one()


async def test_publica_solo_los_programados_vencidos(maker):
    now = datetime.now(timezone.utc)
    await _add(maker, "pub-1", "scheduled", now - timedelta(minutes=1))   # vencido: se publica
    await _add(maker, "pub-2", "scheduled", now + timedelta(hours=1))     # futuro: sigue programado
    await _add(maker, "pub-3", "scheduled", None)                         # sin fecha: no se toca
    await _add(maker, "pub-4", "draft", now - timedelta(days=1))          # borrador: no se toca

    done = await scheduler.publish_due_publications()

    assert [p[0] for p in done] == ["pub-1"]
    assert await _status(maker, "pub-1") == "published"
    assert await _status(maker, "pub-2") == "scheduled"
    assert await _status(maker, "pub-3") == "scheduled"
    assert await _status(maker, "pub-4") == "draft"


async def test_es_idempotente(maker):
    await _add(maker, "pub-1", "scheduled", datetime.now(timezone.utc) - timedelta(seconds=5))
    assert len(await scheduler.publish_due_publications()) == 1
    assert await scheduler.publish_due_publications() == []
