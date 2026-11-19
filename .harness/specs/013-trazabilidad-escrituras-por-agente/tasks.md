---
titulo: "Tasks — Trazabilidad por agente"
tipo: tasks
estado: approved
fecha: 2026-11-19
feature_id: "013"
spec: ./spec.md
plan: ./plan.md
---

# Tareas

Marcar `[x]` solo con salida de terminal. Ejecuta AIRA directo por orden de Carlos (2026-11-19 00:48 CDMX). **[REQUIERE OK]** = toca producción (autorizado por la misma orden).

## A · Backend
- [x] A1 Modelo `AgentWriteLog`, migración `b3c4d5e6f7a8` (up/down probada en Postgres desechable).
- [x] A2 Servicio `agent_write_audit` (listener + consulta) y `AgentKeyService.authenticate`.
- [x] A3 Enganche en `middleware/auth.py`.
- [x] A4 `GET /auth/agent-keys/writes` y esquema.
- [x] A5 Pruebas `tests/unit/test_agent_write_audit.py` (RF-001…RF-010, Postgres desechable).

## B · Cierre
- [x] B1 Docs Art. 11 (RF-011): ADR-036, notas en ADR-032/035, arc42, API/SECURITY/DATABASE, READMEs, conteos.
- [x] B2 **[REQUIERE OK]** Respaldo, migración, recreación de `api` y prueba real con key temporal (criterio 5).

## Cobertura

| RF | Tareas | Test(s) | Estado |
|---|---|---|---|
| RF-001 | A2, A3 | test_agent_write_audit | Pass |
| RF-002 | A2 | test_agent_write_audit | Pass |
| RF-003 | A2 | test_agent_write_audit | Pass |
| RF-004 | A2, A3 | test_agent_write_audit | Pass |
| RF-005 | A2 | test_agent_write_audit | Pass |
| RF-006 | A3 | test_agent_write_audit | Pass |
| RF-007 | A2 | test_agent_write_audit | Pass |
| RF-008 | A1, A2 | test_agent_write_audit | Pass |
| RF-009 | A3 | test_agent_write_audit, test_agent_keys | Pass |
| RF-010 | A4 | test_agent_write_audit | Pass |
| RF-011 | B1 | — | hecho |

## Evidencia

- Pruebas (Postgres 15 desechable): `tests/unit/test_agent_write_audit.py` 11 passed; con `test_agent_keys.py` 26 passed. Mutación: sin el enganche del middleware, `test_create_update_delete_by_key_are_logged_with_agent` falla (`assert [] == [...]`).
- Migración `b3c4d5e6f7a8`: upgrade, `downgrade -1` y upgrade probados sobre la restauración del respaldo de producción (`postgres_db-pre-0013-20261119T065749Z.dump`, 2026-11-19 00:57 CDMX).
- Suite `tests/unit` completa: 506 passed, 16 failed, 4 skipped; los 16 (`test_middleware.py` por la firma antigua de `get_current_user`, `test_database.py`) fallan igual en `HEAD` sin los cambios (16 failed, 11 passed al apartar `src`).
- Producción (2026-11-19, CDMX): respaldo 00:57; imagen previa `cjhirashi-career-api:pre-0013`; migración `b3c4d5e6f7a8` con `docker compose run --rm --no-deps api alembic upgrade head` antes de recrear; `api` recreada 01:09:58 y `/health` 200. Prueba 01:10:20 con key temporal `prueba-trazabilidad` (agent `prueba`) sobre `tags`: POST 201 `tag-5`, PUT 200, DELETE 204; `agent_write_log` quedó con 3 filas (`create`/`update`/`delete`, `agent_id=prueba`, `owner_id=usr-2`); la key en `/auth/agent-keys/writes` → 403; `tags` volvió a 1 fila. Keys de prueba revocadas (`prueba-trazabilidad` y `prueba-trazabilidad-revoc`); las 8 keys reales siguen vigentes y sin tocar.
- Hallazgo (spec 012, no de esta spec): con FastAPI 0.104.1 el `commit` de `get_db` corre después de enviar la respuesta, así que crear/revocar una key y usarla en el mismo instante puede fallar (401, 404, o 200 con la key aún vigente unos ms). Las escrituras de `/career/*` confirman dentro del repositorio y no se ven afectadas.
