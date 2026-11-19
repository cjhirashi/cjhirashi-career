---
titulo: "Plan 012 — API keys de agentes externos"
tipo: plan
estado: draft
fecha: 2026-11-18
feature_id: "012"
spec: ./spec.md
---

# Plan 012 — API keys de agentes externos

## 0 · Decisiones de diseño
1. **Calcado de Synapse** (hash SHA-256 con lookup indexado, índice parcial único por nombre entre vigentes, valor plano una sola vez), adaptado a SQLAlchemy async.
2. **Una sola dependencia de auth:** `get_current_user` reconoce el prefijo `cjc_ak_` y delega en `AgentKeyService.resolve`; el alcance se aplica con el mismo helper que el rol `agent` (`_enforce_agent_scope`), de modo que `/auth/agent-keys` queda cerrado a las keys sin código extra.
3. **Id de la key = UUID** (sin secuencia PG), para no tocar `id_generator`.
4. **`last_used_at` con SAVEPOINT** (`begin_nested`): si falla, no envenena la transacción de la petición.

## 1 · Esquema
`agent_api_keys`: `id` String(36) PK, `owner_id` FK users CASCADE, `label` String(64), `key_hash` String(64) único, `agent_id` String(32) null, `created_at`, `last_used_at`, `revoked_at` (timestamptz). Índice parcial único `(owner_id, label) WHERE revoked_at IS NULL`. Migración `a0c1d2e3f4b5` sobre `9e5a3b7d2c04`.

## 2 · API
`routes/agent_keys.py` bajo `/auth/agent-keys` (POST, GET, PATCH `/{id}`, DELETE `/{id}`); lógica en `services/agent_key_service.py`; esquemas en `schemas/agent_key.py`.

## 3 · Admin
`api/agentKeys.ts` (axios), `pages/AgentKeysPage.tsx` con pestañas, ruta `/settings/agent-keys` y enlace «API keys de agentes» en el grupo Settings del `Sidebar`.

## 4 · Despliegue y verificación
Respaldo de base, migración antes de reiniciar, reconstrucción de `api` y `admin` desde el worktree limpio, aviso previo a Carlos. Prueba real con una key (criterios 1–5).

## 5 · Impacto en documentación
READMEs de `routes`, `services`, `models`, `middleware`, API y Admin; arc42 (08 conceptos transversales: autenticación); ADR de la decisión.
