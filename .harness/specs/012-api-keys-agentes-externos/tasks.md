---
titulo: "Tasks — API keys de agentes externos"
tipo: tasks
estado: draft
fecha: 2026-11-18
feature_id: "012"
spec: ./spec.md
plan: ./plan.md
---

# Tareas

Marcar `[x]` solo con salida de terminal. Ejecuta AIRA directo (orden de Carlos 2026-11-18 23:43 CDMX). **[REQUIERE OK]** = toca producción.

## A · Backend
- [x] A1 Modelo, migración, servicio, esquemas y rutas.
- [x] A2 Autenticación por key en `middleware/auth.py`.
- [x] A3 Pruebas `tests/unit/test_agent_keys.py` (RF-001…RF-007).

## B · Admin
- [x] B1 `api/agentKeys.ts` y `pages/AgentKeysPage.tsx`; ruta y Sidebar.
- [x] B2 Pruebas Vitest y revisión en Chromium (móvil/escritorio, claro/oscuro).

## C · Cierre
- [x] C1 Docs Art. 11 (RF-009) y ADR.
- [ ] C2 **[REQUIERE OK]** Respaldo, migración, reconstrucción y prueba real con una key.

## Cobertura

| RF / doc | Tareas | Test(s) | Estado |
|---|---|---|---|
| RF-001 | A1 | test_agent_keys (SQLite y Postgres) | Pass |
| RF-002 | A1 | test_agent_keys | Pass |
| RF-003 | A1 | test_agent_keys | Pass |
| RF-004 | A1 | test_agent_keys | Pass |
| RF-005 | A2 | test_agent_keys | Pass |
| RF-006 | A2 | test_agent_keys | Pass |
| RF-007 | A2 | test_agent_keys | Pass |
| RF-008 | B1, B2 | AgentKeysPage.test | Pass |
| RF-009 | C1 | — | hecho |
