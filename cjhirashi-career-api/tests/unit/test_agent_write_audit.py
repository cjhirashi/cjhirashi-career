"""Trazabilidad por agente de las escrituras con API key (spec 013). Necesita Postgres desechable (TEST_DATABASE_URL): los ids prefijados usan secuencias."""
import io
import os

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app import app
from database import Base, get_db
from models.agent_write_log import AgentWriteLog
from models.certification import Certification
from models.user import User
from services.agent_write_audit import start_agent_write_audit
from services.auth_service import AuthService
from services.id_generator import TABLE_PREFIXES

pytestmark = pytest.mark.skipif(
    not os.environ.get("TEST_DATABASE_URL"),
    reason="necesita Postgres desechable: exporta TEST_DATABASE_URL=postgresql+asyncpg://…/<db_desechable>",
)


@pytest.fixture
async def env():
    engine = create_async_engine(os.environ["TEST_DATABASE_URL"])
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
        for prefix in TABLE_PREFIXES.values():
            await conn.execute(text(f"CREATE SEQUENCE IF NOT EXISTS {prefix}_id_seq START 1"))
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


async def new_key(client, label="op-prueba", agent_id="prueba", user_id="usr-1") -> dict:
    body = {"label": label}
    if agent_id:
        body["agent_id"] = agent_id
    resp = await client.post("/auth/agent-keys", json=body, headers=session_headers(user_id))
    assert resp.status_code == 201
    return resp.json()


async def log_rows(maker) -> list[AgentWriteLog]:
    async with maker() as s:
        return list((await s.execute(select(AgentWriteLog).order_by(AgentWriteLog.id))).scalars().all())


@pytest.mark.requisito("RF-001")
@pytest.mark.requisito("RF-002")
@pytest.mark.requisito("RF-003")
@pytest.mark.requisito("RF-009")
async def test_create_update_delete_by_key_are_logged_with_agent(env):
    client, maker = env
    key = await new_key(client)
    h = key_headers(key["key"])

    created = await client.post("/career/certifications", json={"name": "traza"}, headers=h)
    assert created.status_code == 201
    cert_id = created.json()["id"]
    updated = await client.put(f"/career/certifications/{cert_id}", json={"name": "traza-2"}, headers=h)
    assert updated.status_code == 200
    deleted = await client.delete(f"/career/certifications/{cert_id}", headers=h)
    assert deleted.status_code == 204

    rows = await log_rows(maker)
    assert [(r.operation, r.method, r.request_path) for r in rows] == [
        ("create", "POST", "/career/certifications"),
        ("update", "PUT", f"/career/certifications/{cert_id}"),
        ("delete", "DELETE", f"/career/certifications/{cert_id}"),
    ]
    assert all(r.agent_id == "prueba" and r.key_id == key["id"] and r.owner_id == "usr-1" for r in rows)
    assert all(r.resource == "certifications" and r.record_id == cert_id for r in rows)
    assert all(r.occurred_at is not None for r in rows)
    async with maker() as s:
        assert await s.get(Certification, cert_id) is None


@pytest.mark.requisito("RF-002")
async def test_update_without_net_change_leaves_no_row(env):
    client, maker = env
    h = key_headers((await new_key(client))["key"])
    cert_id = (await client.post("/career/certifications", json={"name": "igual"}, headers=h)).json()["id"]
    assert (await client.put(f"/career/certifications/{cert_id}", json={"name": "igual"}, headers=h)).status_code == 200
    assert [r.operation for r in await log_rows(maker)] == ["create"]


@pytest.mark.requisito("RF-005")
async def test_reads_and_failed_writes_leave_no_rows(env):
    client, maker = env
    h = key_headers((await new_key(client))["key"])
    assert (await client.get("/career/certifications", headers=h)).status_code == 200
    assert (await client.put("/career/certifications/crt-999", json={"name": "x"}, headers=h)).status_code == 404
    assert (await client.delete("/career/certifications/crt-999", headers=h)).status_code == 404
    assert (await client.post("/career/certifications", json={}, headers=h)).status_code == 422
    assert (await client.post("/career/portal-contact", json={}, headers=h)).status_code == 201
    assert (await client.post("/career/portal-contact", json={}, headers=h)).status_code == 409
    assert [r.operation for r in await log_rows(maker)] == ["create"]


@pytest.mark.requisito("RF-005")
async def test_row_and_change_commit_or_roll_back_together(env):
    _, maker = env
    async with maker() as s:
        start_agent_write_audit(s, owner_id="usr-1", key_id="k-1", agent_id="prueba", method="POST", path="/career/certifications")
        s.add(Certification(user_id="usr-1", name="a-revertir"))
        await s.flush()
        assert len((await s.execute(select(AgentWriteLog))).scalars().all()) == 1
        await s.rollback()
    assert await log_rows(maker) == []
    async with maker() as s:
        start_agent_write_audit(s, owner_id="usr-1", key_id="k-1", agent_id="prueba", method="POST", path="/career/certifications")
        s.add_all([Certification(user_id="usr-1", name="a"), Certification(user_id="usr-1", name="b")])
        await s.commit()
    assert len(await log_rows(maker)) == 2


@pytest.mark.requisito("RF-003")
async def test_each_deleted_record_of_a_request_gets_its_own_row(env):
    _, maker = env
    async with maker() as s:
        a, b = Certification(user_id="usr-1", name="a"), Certification(user_id="usr-1", name="b")
        s.add_all([a, b])
        await s.commit()
        ids = {a.id, b.id}
    async with maker() as s:
        start_agent_write_audit(s, owner_id="usr-1", key_id="k-1", agent_id="prueba", method="DELETE", path="/career/certifications/x")
        for cert in (await s.execute(select(Certification))).scalars().all():
            await s.delete(cert)
        await s.commit()
    rows = await log_rows(maker)
    assert {r.record_id for r in rows} == ids and {r.operation for r in rows} == {"delete"}


@pytest.mark.requisito("RF-004")
async def test_file_upload_by_key_is_logged(env, monkeypatch):
    client, maker = env
    from routes import files as files_route

    monkeypatch.setattr(files_route.storage_service, "upload_file", lambda **kw: "docs/prueba.txt")
    monkeypatch.setattr(files_route.storage_service, "get_public_url", lambda name: f"https://x/{name}")
    h = key_headers((await new_key(client))["key"])
    resp = await client.post("/files", files={"file": ("prueba.txt", io.BytesIO(b"hola"), "text/plain")}, headers=h)
    assert resp.status_code == 201
    rows = await log_rows(maker)
    assert [(r.operation, r.resource, r.method, r.request_path, r.agent_id) for r in rows] == [
        ("create", "file_uploads", "POST", "/files", "prueba")
    ]
    assert rows[0].record_id == resp.json()["id"]


@pytest.mark.requisito("RF-006")
async def test_owner_session_writes_are_not_logged(env):
    client, maker = env
    assert (await client.post("/career/certifications", json={"name": "mia"}, headers=session_headers())).status_code == 201
    assert await log_rows(maker) == []


@pytest.mark.requisito("RF-007")
async def test_agent_id_is_snapshot_at_write_time_and_nullable(env):
    client, maker = env
    key = await new_key(client, agent_id="aira")
    h = key_headers(key["key"])
    await client.post("/career/certifications", json={"name": "uno"}, headers=h)
    assert (await client.patch(f"/auth/agent-keys/{key['id']}", json={"agent_id": "tukey"}, headers=session_headers())).status_code == 200
    await client.post("/career/certifications", json={"name": "dos"}, headers=h)
    assert (await client.delete(f"/auth/agent-keys/{key['id']}", headers=session_headers())).status_code == 204
    anon = await new_key(client, label="sin-agente", agent_id=None)
    await client.post("/career/certifications", json={"name": "tres"}, headers=key_headers(anon["key"]))

    rows = await log_rows(maker)
    assert [(r.agent_id, r.key_id) for r in rows] == [("aira", key["id"]), ("tukey", key["id"]), (None, anon["id"])]


@pytest.mark.requisito("RF-008")
async def test_log_never_stores_key_hash_or_payload(env):
    client, maker = env
    key = await new_key(client)
    await client.post("/career/certifications", json={"name": "texto-secreto-xyz", "notes": "dato-personal-xyz"}, headers=key_headers(key["key"]))
    async with maker() as s:
        dump = (await s.execute(text("SELECT row_to_json(w)::text FROM agent_write_log w"))).scalars().all()
    assert dump
    blob = " ".join(dump)
    assert key["key"] not in blob and "xyz" not in blob
    assert set(AgentWriteLog.__table__.columns.keys()) == {
        "id", "occurred_at", "owner_id", "agent_id", "key_id", "method", "request_path", "operation", "resource", "record_id",
    }


@pytest.mark.requisito("RF-010")
async def test_writes_endpoint_filters_pages_and_scopes_to_owner(env):
    client, maker = env
    aira = await new_key(client, label="op-aira", agent_id="aira")
    tukey = await new_key(client, label="op-tukey", agent_id="tukey")
    other = await new_key(client, label="op-otro", agent_id="aira", user_id="usr-2")
    a1 = (await client.post("/career/certifications", json={"name": "a1"}, headers=key_headers(aira["key"]))).json()["id"]
    await client.post("/career/certifications", json={"name": "t1"}, headers=key_headers(tukey["key"]))
    await client.delete(f"/career/certifications/{a1}", headers=key_headers(aira["key"]))
    await client.post("/career/certifications", json={"name": "o1"}, headers=key_headers(other["key"]))

    s = session_headers()
    allrows = (await client.get("/auth/agent-keys/writes", headers=s)).json()
    assert len(allrows) == 3 and [r["operation"] for r in allrows] == ["delete", "create", "create"]
    assert set(allrows[0]) == {"id", "occurred_at", "agent_id", "key_id", "operation", "resource", "record_id", "method", "request_path"}

    by_agent = (await client.get("/auth/agent-keys/writes", params={"agent_id": "aira"}, headers=s)).json()
    assert [r["operation"] for r in by_agent] == ["delete", "create"] and {r["record_id"] for r in by_agent} == {a1}
    assert [r["agent_id"] for r in (await client.get("/auth/agent-keys/writes", params={"resource": "certifications", "operation": "create", "key_id": tukey["id"]}, headers=s)).json()] == ["tukey"]
    assert len((await client.get("/auth/agent-keys/writes", params={"record_id": a1}, headers=s)).json()) == 2
    assert len((await client.get("/auth/agent-keys/writes", params={"limit": 1, "skip": 1}, headers=s)).json()) == 1
    assert (await client.get("/auth/agent-keys/writes", params={"since": "2999-01-01T00:00:00+00:00"}, headers=s)).json() == []
    assert (await client.get("/auth/agent-keys/writes", params={"operation": "drop"}, headers=s)).status_code == 422

    theirs = (await client.get("/auth/agent-keys/writes", headers=session_headers("usr-2"))).json()
    assert len(theirs) == 1 and theirs[0]["record_id"] != a1


@pytest.mark.requisito("RF-010")
async def test_writes_endpoint_is_closed_to_api_keys(env):
    client, _ = env
    key = await new_key(client)
    assert (await client.get("/auth/agent-keys/writes", headers=key_headers(key["key"]))).status_code == 403
    assert (await client.get("/auth/agent-keys/writes")).status_code in (401, 403)
