"""Superficie para agentes por manifiesto (spec 014). Lo que toca datos necesita Postgres desechable (TEST_DATABASE_URL)."""
import base64
import json
import os
import re
import sys
from pathlib import Path

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app import app
from database import Base, get_db
from models.user import User
from routes.career_agent import CREATABLE_RESOURCES, CUT_MARK, RESOURCES
from routes.career_common import RESOURCE_SPECS
from services import storage_service
from services.auth_service import AuthService
from services.id_generator import TABLE_PREFIXES

sys.path.insert(0, str(Path(__file__).parents[2] / "scripts"))
import generate_agent_manifest as generator  # noqa: E402

needs_postgres = pytest.mark.skipif(
    not os.environ.get("TEST_DATABASE_URL"), reason="necesita Postgres desechable (TEST_DATABASE_URL)"
)

# Cómo llega un agente a cada ruta de /career: la forma genérica de la ruta → herramienta.
_CRUD = {
    ("get", "/career/{r}"): "listar",
    ("get", "/career/{r}/count"): "listar",  # devuelve `total`
    ("get", "/career/{r}/distinct/{field}"): "valores",
    ("get", "/career/{r}/{item_id}"): "ver",
    ("post", "/career/{r}"): "crear",
    ("put", "/career/{r}/{item_id}"): "actualizar",
    ("delete", "/career/{r}/{item_id}"): "borrar",
}
_ANALYTICS = {
    ("get", "/career/{r}"): "analitica_listar",
    ("get", "/career/{r}/count"): "analitica_contar",
    ("get", "/career/{r}/{item_id}"): "analitica_ver",
}


def _reached_by(method: str, path: str, tools: dict):
    parts = path.split("/")[2:]
    if parts[0] == "portal-metrics":
        if parts[1] == "funnel":
            return "embudo"
        if parts[1] == "rebuild":
            return "recalcular_metricas"
        return "metricas" if parts[1] in tools["metricas"]["view"]["enum"] else None
    if parts[0] == "metrics":
        return "resumen" if parts[1] in tools["resumen"]["view"]["enum"] else None
    if parts[0] == "search-plans" and len(parts) > 2 and parts[2] in ("week", "summary", "weeks"):
        return {"week": "plan_semana", "summary": "plan_resumen", "weeks": "plan_cerrar_semana"}[parts[2]]
    if path == "/career/github/repos":
        return "repos_github"
    generic = path.replace(f"/career/{parts[0]}", "/career/{r}", 1)
    for table, tool in ((_CRUD, "listar"), (_ANALYTICS, "analitica_listar")):
        if parts[0] in tools[tool]["resource"]["enum"]:
            name = table.get((method, generic))
            if name == "crear" and parts[0] not in tools["crear"]["resource"]["enum"]:
                return None
            return name
    return None


@pytest.mark.requisito("RF-001")
def test_every_career_operation_is_reachable_from_the_manifest():
    tools = {t["nombre"].removeprefix("career_"): t["parametros"]["properties"] for t in generator.build()["herramientas"]}
    operations = [
        (method, path)
        for path, item in app.openapi()["paths"].items()
        if path.startswith("/career/") and not path.startswith("/career/agent/")
        for method in item
    ]
    assert len(operations) > 200
    missing = [op for op in operations if _reached_by(*op, tools) not in tools]
    assert missing == []


@pytest.mark.requisito("RF-001")
def test_published_manifest_is_the_generated_one_and_points_at_real_routes():
    published = generator.TARGET.read_text()
    assert published == generator.render(), "corre scripts/generate_agent_manifest.py"
    assert not re.search(r"carlos|hirashi|@|\+52", published, re.IGNORECASE)
    manifest = json.loads(published)
    assert len(manifest["instrucciones"]) <= 8_000 and len(manifest["herramientas"]) <= 40
    openapi = app.openapi()["paths"]
    for tool in manifest["herramientas"]:
        properties = tool["parametros"]["properties"]
        assert set(tool["consulta"]) <= set(properties), tool["nombre"]
        assert tool["aprobacion"] == (tool["metodo"] == "DELETE")
        template = tool["ruta"].removeprefix("/api")
        choices = [template]
        for name in re.findall(r"\{(\w+)\}", template):
            if "enum" in properties[name]:
                choices = [c.replace("{" + name + "}", v) for c in choices for v in properties[name]["enum"]]
        for path in choices:
            shape = re.sub(r"\{\w+\}", "{}", path)
            matches = [p for p in openapi if re.sub(r"\{\w+\}", "{}", p) == shape]
            assert matches and tool["metodo"].lower() in openapi[matches[0]], (tool["nombre"], path)
    assert manifest["identidad"].removeprefix("/api") in openapi


@pytest.mark.requisito("RF-002")
def test_every_writable_resource_is_offered():
    assert set(RESOURCES) == set(RESOURCE_SPECS) & set(RESOURCES)
    writable = {p.split("/")[2] for p, item in app.openapi()["paths"].items()
                if p.startswith("/career/") and not p.startswith("/career/agent/") and "put" in item}
    assert set(RESOURCES) == writable
    assert set(RESOURCES) - set(CREATABLE_RESOURCES) == {"contact-messages"}


@pytest.fixture
async def env(monkeypatch):
    engine = create_async_engine(os.environ["TEST_DATABASE_URL"])
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
        for prefix in TABLE_PREFIXES.values():
            await conn.execute(text(f"CREATE SEQUENCE IF NOT EXISTS {prefix}_id_seq START 1"))
    maker = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    async with maker() as s:
        s.add(User(id="usr-1", username="owner", email="o@x.com", password_hash="x", is_active=True))
        await s.commit()

    async def override_get_db():
        async with maker() as session:
            try:
                yield session
                await session.commit()
            except Exception:
                await session.rollback()
                raise

    stored = {}
    monkeypatch.setattr(storage_service, "upload_file",
                        lambda data, original_filename, **kw: stored.setdefault(original_filename, data.read()) and original_filename)
    monkeypatch.setattr(storage_service, "get_public_url", lambda key: f"https://files.test/{key}")
    app.dependency_overrides[get_db] = override_get_db
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        token, _ = AuthService.create_access_token(data={"sub": "usr-1"})
        owner = {"Authorization": f"Bearer {token}"}
        created = await client.post("/auth/agent-keys", json={"label": "elbora", "agent_id": "main"}, headers=owner)
        agent = {"Authorization": f"Bearer {created.json()['key']}"}
        client.stored = stored
        yield client, agent, owner
    app.dependency_overrides.pop(get_db, None)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await engine.dispose()


async def _create(client, agent, resource, data):
    response = await client.post("/career/agent/write", params={"resource": resource}, json={"data": data}, headers=agent)
    assert response.status_code == 201, response.text
    return {"resource": resource, "id": response.json()["id"]}


@needs_postgres
@pytest.mark.requisito("RF-003")
async def test_identity_accepts_a_key_and_rejects_an_invalid_one(env):
    client, agent, _ = env
    ok = await client.get("/career/agent/identity", headers=agent)
    assert (ok.status_code, ok.json()) == (200, {"agente": "main"})
    bad = await client.get("/career/agent/identity", headers={"Authorization": "Bearer cjc_ak_" + "x" * 43})
    assert bad.status_code == 401


@needs_postgres
@pytest.mark.requisito("RF-003")
async def test_key_stays_outside_account_and_file_administration(env):
    client, agent, _ = env
    for method, path in (("get", "/auth/agent-keys"), ("post", "/auth/agent-keys"), ("get", "/files"),
                         ("delete", "/files/fil-1"), ("patch", "/files/fil-1/visibility"), ("get", "/pdf-templates")):
        assert (await client.request(method.upper(), path, headers=agent)).status_code == 403, path


@needs_postgres
@pytest.mark.requisito("RF-004")
async def test_full_control_of_a_project_publish_hide_and_delete(env, monkeypatch):
    client, agent, owner = env
    from routes import public
    monkeypatch.setattr(public, "USER_ID", "usr-1")
    item = await _create(client, agent, "projects", {"title": "Demo", "slug": "demo", "status": "archived"})
    assert (await client.get("/public/projects/demo")).status_code == 404

    published = await client.put("/career/agent/write", params=item, json={"data": {"status": "active", "is_featured": True}}, headers=agent)
    assert published.status_code == 200, published.text
    assert (await client.get("/public/projects/demo")).status_code == 200

    listed = (await client.get("/career/agent/records", params={"resource": "projects", "fields": "title"}, headers=agent)).json()
    assert listed == {"total": 1, "next_skip": None, "items": [{"id": item["id"], "title": "Demo"}]}
    assert (await client.delete("/career/agent/write", params=item, headers=agent)).status_code == 204
    assert (await client.get("/career/agent/record", params=item, headers=agent)).status_code == 404
    writes = (await client.get("/auth/agent-keys/writes", headers=owner)).json()
    assert [w["operation"] for w in writes] == ["delete", "update", "create"]
    assert {(w["agent_id"], w["resource"]) for w in writes} == {("main", "projects")}


@needs_postgres
@pytest.mark.requisito("RF-004")
async def test_every_resource_lists_and_describes_its_fields(env):
    client, agent, _ = env
    for resource in RESOURCES:
        listed = await client.get("/career/agent/records", params={"resource": resource}, headers=agent)
        assert listed.status_code == 200, (resource, listed.text)
        described = await client.get("/career/agent/fields", params={"resource": resource}, headers=agent)
        assert described.json()["editable_fields"] and described.json()["fields"], resource
        assert described.json()["creatable"] == (resource in CREATABLE_RESOURCES), resource


@needs_postgres
@pytest.mark.requisito("RF-005")
async def test_unknown_invalid_or_cut_values_are_rejected(env):
    client, agent, _ = env
    params = {"resource": "vacancies"}
    for data, word in (({"company": "A", "exact_role": "B", "stage": "x"}, "stage"),
                       ({"company": "A"}, "exact_role"),
                       ({"company": "A", "exact_role": "B" + CUT_MARK}, "recorte")):
        response = await client.post("/career/agent/write", params=params, json={"data": data}, headers=agent)
        assert response.status_code == 422 and word in response.json()["detail"], response.text
    assert (await client.get("/career/agent/records", params=params, headers=agent)).json()["total"] == 0
    message = await client.post("/career/agent/write", params={"resource": "contact-messages"}, json={"data": {}}, headers=agent)
    assert message.status_code == 422


@needs_postgres
@pytest.mark.requisito("RF-006")
async def test_long_texts_are_read_in_chunks_and_edited_in_place(env):
    client, agent, _ = env
    body = "INICIO " + "x" * 90_000 + " FIN"
    item = await _create(client, agent, "projects", {"title": "Largo", "status": "archived", "tecnico": body})

    record = (await client.get("/career/agent/record", params=item, headers=agent)).json()
    assert record["_long_fields"] == {"tecnico": len(body)} and record["tecnico"].endswith(CUT_MARK)

    read, offset = "", 0
    while offset is not None:
        chunk = (await client.get("/career/agent/record", params={**item, "field": "tecnico", "offset": offset}, headers=agent)).json()
        read, offset = read + chunk["text"], chunk["next_offset"]
    assert read == body

    edit = await client.patch("/career/agent/text", params=item, json={"field": "tecnico", "find": "INICIO", "replace": "COMIENZO"}, headers=agent)
    assert edit.status_code == 200, edit.text
    await client.patch("/career/agent/text", params=item, json={"field": "tecnico", "append": "\nanexo"}, headers=agent)
    after = (await client.get("/career/agent/record", params={**item, "field": "tecnico", "offset": 80_000}, headers=agent)).json()
    assert after["text"].endswith(" FIN\nanexo") and after["total_chars"] == len(body) + 2 + 6

    for wrong in ({"field": "tecnico", "find": "x", "replace": "y"}, {"field": "tecnico", "find": "no-está", "replace": ""},
                  {"field": "tecnico"}, {"field": "id", "append": "z"}, {"field": "is_featured", "append": "z"}):
        assert (await client.patch("/career/agent/text", params=item, json=wrong, headers=agent)).status_code == 422, wrong


@needs_postgres
@pytest.mark.requisito("RF-006")
async def test_long_listings_are_split_so_the_client_does_not_truncate_them(env):
    client, agent, _ = env
    for n in range(40):
        await _create(client, agent, "projects", {"title": f"p{n}", "status": "archived",
                                                  **{f: "y" * 500 for f in ("presentacion", "tecnico", "estado", "notes", "card_summary")}})
    seen, skip = [], 0
    while skip is not None:
        response = await client.get("/career/agent/records", params={"resource": "projects", "limit": 100, "skip": skip}, headers=agent)
        assert len(response.text) < 60_000
        page = response.json()
        seen, skip = seen + [i["id"] for i in page["items"]], page["next_skip"]
    assert len(seen) == len(set(seen)) == 40


@needs_postgres
@pytest.mark.requisito("RF-007")
async def test_files_are_uploaded_from_json(env):
    client, agent, owner = env
    svg = await client.post("/career/agent/files", json={"filename": "d.svg", "content": "<svg/>"}, headers=agent)
    assert svg.status_code == 201, svg.text
    assert (svg.json()["mime_type"], svg.json()["download_url"]) == ("image/svg+xml", "https://files.test/d.svg")
    binary = await client.post("/career/agent/files", json={"filename": "a.bin", "content_base64": base64.b64encode(b"\x00\x01").decode()}, headers=agent)
    assert binary.status_code == 201 and client.stored["a.bin"] == b"\x00\x01"
    for wrong in ({"filename": "a.txt"}, {"filename": "a.txt", "content_base64": "###"}):
        assert (await client.post("/career/agent/files", json=wrong, headers=agent)).status_code == 422
    writes = (await client.get("/auth/agent-keys/writes", headers=owner)).json()
    assert {w["resource"] for w in writes} == {"file_uploads"}
