---
titulo: "Plan 013 — Trazabilidad por agente"
tipo: plan
estado: approved
fecha: 2026-11-19
feature_id: "013"
spec: ./spec.md
---

# Plan 013 — Trazabilidad por agente

## 1 · Esquema
`agent_write_log`: `id` BigInteger PK autoincremental, `occurred_at` timestamptz, `owner_id` String(20), `agent_id` String(32) nulo, `key_id` String(36), `method` String(8), `request_path` String(300), `operation` String(6), `resource` String(100), `record_id` String(100) nulo. Índices `(owner_id, agent_id, occurred_at)` y `(resource, record_id)`. Migración `b3c4d5e6f7a8` sobre `a0c1d2e3f4b5`, solo `CREATE TABLE`/`DROP TABLE`.

## 2 · Código (API)
1. `models/agent_write_log.py` (+ `models/__init__.py`).
2. `services/agent_write_audit.py`: `start_agent_write_audit(db, …)` pone el contexto en `db.sync_session.info`; listener `after_flush` sobre `Session` que, con contexto presente, inserta (Core, misma conexión) una fila por objeto nuevo, modificado de verdad o borrado, sin duplicar por petición; `AgentWriteAuditService.list` para la consulta.
3. `AgentKeyService.authenticate` devuelve `(key, dueño)`; `resolve` lo conserva.
4. `middleware/auth.py`: tras autenticar con key y validar alcance, `start_agent_write_audit` solo para POST/PUT/PATCH/DELETE.
5. `routes/agent_keys.py` + `schemas/agent_key.py`: `GET /auth/agent-keys/writes`.

## 3 · Despliegue
Respaldo `pg_dump` de `career_db`; imagen previa etiquetada `:pre-0013`; migración con `docker compose run --rm` **antes** de recrear `api`; `up -d --force-recreate --no-deps api`; `/health`; prueba real con key temporal `prueba-trazabilidad` (agent `prueba`) sobre `tags`; revocar la key.

## 4 · Impacto en documentación
ADR-036 (nuevo) y notas en ADR-032/035 + índice; arc42 06, 08, 11 (R3), 12; `docs/API.md`, `docs/SECURITY.md`, `docs/DATABASE.md`; READMEs de `models`, `services`, `routes`, `middleware`, `alembic/versions`; conteos medidos; `state.md`.
