"""API keys de agentes externos (spec 012). SQLite in-memory; con TEST_DATABASE_URL (Postgres desechable) corre ahí."""
import os

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app import app
from database import Base, get_db
from models.agent_api_key import AgentApiKey
from models.user import User
from services.agent_key_service import API_KEY_PREFIX, AgentKeyService, hash_api_key
from services.auth_service import AuthService


@pytest.fixture
async def env():
    pg_url = os.environ.get("TEST_DATABASE_URL")
    if pg_url:
        engine = create_async_engine(pg_url)
    else:
        engine = create_async_engine(
            "sqlite+aiosqlite:///:memory:", poolclass=StaticPool, connect_args={"check_same_thread": False}
        )
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    maker = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with maker() as s:
        s.add_all([
            User(id="usr-1", username="carlos", email="c@x.com", password_hash="x", is_active=True),
            User(id="usr-2", username="otro", email="o@x.com", password_hash="x", is_active=True),
        ])
        await s.commit()

    async def override_get_db():
        async with maker() as session:
            try:
                yield session
                await session.commit()
            except Exception:
                await session.rollback()
                raise

    app.dependency_overrides[get_db] = override_get_db
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        yield client, maker
    app.dependency_overrides.pop(get_db, None)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await engine.dispose()


def session_headers(user_id: str = "usr-1") -> dict:
    token, _ = AuthService.create_access_token(data={"sub": user_id})
    return {"Authorization": f"Bearer {token}"}


def key_headers(raw: str) -> dict:
    return {"Authorization": f"Bearer {raw}"}


async def create_key(client, label="op-chatgpt", agent_id=None, user_id="usr-1"):
    body = {"label": label}
    if agent_id:
        body["agent_id"] = agent_id
    return await client.post("/auth/agent-keys", json=body, headers=session_headers(user_id))


@pytest.mark.requisito("RF-001")
async def test_create_returns_plain_key_once_and_stores_only_hash(env):
    client, maker = env
    resp = await create_key(client, agent_id="aira")
    assert resp.status_code == 201
    data = resp.json()
    assert data["key"].startswith(API_KEY_PREFIX) and len(data["key"]) == len(API_KEY_PREFIX) + 43
    assert data["agent_id"] == "aira"
    async with maker() as s:
        row = (await s.execute(select(AgentApiKey))).scalar_one()
        assert row.key_hash == hash_api_key(data["key"])
        assert data["key"] not in (row.key_hash, row.label, row.agent_id or "")


@pytest.mark.requisito("RF-001")
@pytest.mark.parametrize("body", [{"label": ""}, {"label": "x" * 65}, {"label": "ok", "agent_id": "Aira Mayus"}])
async def test_create_validates_input(env, body):
    client, _ = env
    resp = await client.post("/auth/agent-keys", json=body, headers=session_headers())
    assert resp.status_code == 422


@pytest.mark.requisito("RF-002")
async def test_label_unique_among_active_and_reusable_after_revoke(env):
    client, _ = env
    first = (await create_key(client)).json()
    assert (await create_key(client)).status_code == 409
    assert (await create_key(client, user_id="usr-2")).status_code == 201
    assert (await client.delete(f"/auth/agent-keys/{first['id']}", headers=session_headers())).status_code == 204
    assert (await create_key(client)).status_code == 201


@pytest.mark.requisito("RF-003")
async def test_list_never_exposes_key_or_hash_and_is_scoped_to_owner(env):
    client, _ = env
    await create_key(client, label="a")
    await create_key(client, label="b", user_id="usr-2")
    resp = await client.get("/auth/agent-keys", headers=session_headers())
    assert resp.status_code == 200
    items = resp.json()
    assert [i["label"] for i in items] == ["a"]
    assert set(items[0]) == {"id", "label", "agent_id", "created_at", "last_used_at", "revoked_at"}


@pytest.mark.requisito("RF-004")
async def test_update_and_revoke_only_own_and_active_keys(env):
    client, _ = env
    key = (await create_key(client)).json()
    url = f"/auth/agent-keys/{key['id']}"
    ok = await client.patch(url, json={"agent_id": "tukey"}, headers=session_headers())
    assert ok.status_code == 200 and ok.json()["agent_id"] == "tukey"
    assert (await client.patch(url, json={"agent_id": "x"}, headers=session_headers("usr-2"))).status_code == 404
    assert (await client.delete(url, headers=session_headers("usr-2"))).status_code == 404
    assert (await client.delete(url, headers=session_headers())).status_code == 204
    assert (await client.patch(url, json={"agent_id": "x"}, headers=session_headers())).status_code == 404
    assert (await client.delete("/auth/agent-keys/no-existe", headers=session_headers())).status_code == 404


@pytest.mark.requisito("RF-005")
async def test_key_authenticates_as_owner_and_invalid_or_revoked_give_same_401(env):
    client, _ = env
    created = (await create_key(client)).json()
    ok = await client.get("/career/market-segments", headers=key_headers(created["key"]))
    assert ok.status_code == 200

    bad = [
        API_KEY_PREFIX + "A" * 43,
        API_KEY_PREFIX + "corta",
        "cjc_ak_",
    ]
    bodies = []
    for raw in bad:
        r = await client.get("/career/market-segments", headers=key_headers(raw))
        assert r.status_code == 401
        bodies.append(r.json())
    await client.delete(f"/auth/agent-keys/{created['id']}", headers=session_headers())
    revoked = await client.get("/career/market-segments", headers=key_headers(created["key"]))
    assert revoked.status_code == 401
    assert all(b == revoked.json() for b in bodies)


@pytest.mark.requisito("RF-005")
async def test_key_of_inactive_owner_is_rejected(env):
    client, maker = env
    created = (await create_key(client)).json()
    async with maker() as s:
        user = await s.get(User, "usr-1")
        user.is_active = False
        await s.commit()
    r = await client.get("/career/market-segments", headers=key_headers(created["key"]))
    assert r.status_code == 401


@pytest.mark.requisito("RF-006")
@pytest.mark.parametrize("method,path", [
    ("GET", "/auth/agent-keys"),
    ("POST", "/auth/agent-keys"),
    ("GET", "/notifications"),
    ("GET", "/files"),
])
async def test_key_scope_is_limited_to_career_and_file_upload(env, method, path):
    client, _ = env
    created = (await create_key(client)).json()
    r = await client.request(method, path, headers=key_headers(created["key"]), json={"label": "x"} if method == "POST" else None)
    assert r.status_code == 403


@pytest.mark.requisito("RF-007")
async def test_last_used_is_updated_on_use(env):
    client, maker = env
    created = (await create_key(client)).json()
    await client.get("/career/market-segments", headers=key_headers(created["key"]))
    async with maker() as s:
        row = await s.get(AgentApiKey, created["id"])
        assert row.last_used_at is not None


@pytest.mark.requisito("RF-007")
async def test_touch_failure_does_not_break_resolution(env):
    client, maker = env
    created = (await create_key(client)).json()

    async with maker() as s:
        def failing_savepoint():
            raise RuntimeError("savepoint failed")

        s.begin_nested = failing_savepoint
        owner = await AgentKeyService(s).resolve(created["key"])
        assert owner is not None and owner.id == "usr-1"
