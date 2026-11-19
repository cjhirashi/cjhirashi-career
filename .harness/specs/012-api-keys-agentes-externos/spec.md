---
titulo: "API keys para conectar agentes de IA externos desde el Admin"
tipo: spec
estado: approved
fecha: 2026-11-18
feature_id: "012"
anchor_mode: advisory
anchor_commit: null
covers:
  - .harness/specs/012-api-keys-agentes-externos/**
  - cjhirashi-career-api/src/models/agent_api_key.py
  - cjhirashi-career-api/src/schemas/agent_key.py
  - cjhirashi-career-api/src/routes/agent_keys.py
  - cjhirashi-career-api/src/services/agent_key_service.py
  - cjhirashi-career-api/src/middleware/auth.py
  - cjhirashi-career-api/alembic/versions/*agent_api_keys*.py
  - cjhirashi-career-api/tests/unit/test_agent_keys.py
  - cjhirashi-career-admin/src/pages/AgentKeysPage.tsx
  - cjhirashi-career-admin/src/api/agentKeys.ts
  - cjhirashi-career-admin/src/components/Sidebar.tsx
  - cjhirashi-career-admin/src/App.tsx
---

# API keys para conectar agentes de IA externos desde el Admin

## 1 · Contexto

Los agentes externos entran hoy a la API con una cuenta de usuario de rol `agent` (usuario y contraseña, JWT que caduca). Carlos (2026-11-18 23:36 CDMX) pidió la misma mecánica que ya usa Synapse: crear desde el Admin una API key de larga vida para conectar un agente de IA externo a la API de career. Decisiones (aprobadas por Carlos al ordenar la ejecución directa): prefijo `cjc_ak_`; la key actúa como su dueño con el mismo alcance del rol `agent` (solo `/career/*` y `POST /files`, ADR-032); sin permisos por bóveda ni «administrador» (no existen en career); `agent_id` opcional como etiqueta de identidad; las cuentas de agente por contraseña siguen funcionando.

## 2 · Alcance

### En alcance
- Tabla `agent_api_keys` (solo hash SHA-256), servicio y endpoints `/auth/agent-keys` (crear, listar, reasignar agente, revocar).
- Autenticación por `Authorization: Bearer cjc_ak_…` en el mismo middleware que el JWT.
- Página «API keys» en el Admin (Settings) con «Mis API keys» y «Cómo conectar un agente».

### Fuera de alcance
- Migrar la herramienta `career_api` de OpenClaw a key (paso aparte).
- Caducidad automática, permisos por recurso, auditoría de escrituras por key (ADR-032).
- Retirar las cuentas de agente por contraseña.

## 3 · Requisitos

- **RF-001** `POST /auth/agent-keys` (sesión del dueño) con `label` (1–64) y `agent_id` opcional (`^[a-z0-9][a-z0-9-]{0,31}$`) devuelve 201 con la key `cjc_ak_` + 43 caracteres URL-safe (256 bits); el valor plano viaja solo en esa respuesta y en la base solo se guarda su SHA-256.
- **RF-002** `label` es único por dueño entre keys vigentes (409 si se repite); revocar libera el nombre.
- **RF-003** `GET /auth/agent-keys` lista las keys del dueño (vigentes y revocadas) con `id`, `label`, `agent_id`, `created_at`, `last_used_at`, `revoked_at`; nunca el valor ni el hash.
- **RF-004** `PATCH /auth/agent-keys/{id}` cambia `agent_id` de una key vigente propia; `DELETE` la revoca (204). Una key ajena o inexistente da 404.
- **RF-005** Una petición con `Authorization: Bearer <key vigente>` se autentica como el dueño de la key. Key mal formada, inexistente, revocada o de dueño inactivo → 401 idéntico.
- **RF-006** La key queda limitada al alcance del rol `agent`: `/career/*` y `POST /files`; el resto (incluido `/auth/agent-keys`) responde 403. Una key no puede crear ni revocar keys.
- **RF-007** `last_used_at` se actualiza en cada uso válido en modo mejor esfuerzo: un fallo al escribirlo no rompe la petición.
- **RF-008** Admin: página «API keys» con lista (activas y revocadas), creación (nombre + agente opcional), secreto visible una vez con botón copiar, revocar con confirmación, y la pestaña «Cómo conectar un agente» (URL base, encabezado, prueba con curl, instrucción para pegar al agente).
- **RF-009** README y docs que describan agentes/autenticación quedan al día en el mismo commit (Art. 11).

## 4 · Criterios de aceptación

1. Crear una key en el Admin la muestra una sola vez; al recargar, solo aparece en la lista sin su valor.
2. `curl -H "Authorization: Bearer <key>" https://<host>/api/career/...` responde 200 con datos del dueño.
3. La misma key en `/auth/agent-keys` o `/notifications` responde 403.
4. Tras revocarla, la misma petición responde 401.
5. Ninguna columna de la base contiene el valor plano.

## 5 · UX

Móvil primero (390 px útiles ~270 con riel): tarjetas apiladas por key, acciones con área de toque ≥40 px, sin textos truncados ni partidos; el secreto en bloque monoespaciado con ajuste de línea y botón «Copiar». Estados: cargando, vacío con llamada a crear, error de carga con reintentar, error de creación (nombre repetido), secreto recién creado. Tema claro y oscuro con las clases del sistema «Glass Steel» (`card`, `btn`, tokens de `index.css`). Contraste WCAG AA; revisión en Chromium real (Art. 8).
