---
titulo: "Trazabilidad por agente de las escrituras hechas con API key"
tipo: spec
estado: approved
fecha: 2026-11-19
feature_id: "013"
anchor_mode: advisory
anchor_commit: null
covers:
  - .harness/specs/013-trazabilidad-escrituras-por-agente/**
  - cjhirashi-career-api/src/models/agent_write_log.py
  - cjhirashi-career-api/src/services/agent_write_audit.py
  - cjhirashi-career-api/src/services/agent_key_service.py
  - cjhirashi-career-api/src/middleware/auth.py
  - cjhirashi-career-api/src/routes/agent_keys.py
  - cjhirashi-career-api/src/schemas/agent_key.py
  - cjhirashi-career-api/alembic/versions/*agent_write_log*.py
  - cjhirashi-career-api/tests/unit/test_agent_write_audit.py
---

# Trazabilidad por agente de las escrituras hechas con API key

## 1 · Contexto

Las API keys (spec 012, ADR-035) autentican como el dueño: el servidor no distingue qué agente escribió (`created_by` no existe en `/career/*` y `audit_logs` ya no recibe filas). Carlos (2026-11-19 00:48 CDMX, Telegram 1827) ordenó que cada escritura hecha con una key deje registrado el `agent_id` de esa key. Las 7 keys de OpenClaw ya están en producción y el plugin manda a cada agente con la suya.

## 2 · Alcance

### En alcance
- Registro, en la misma transacción de la escritura, de cada cambio real (alta, edición, baja) hecho con una API key de agente en `/career/*` y `POST /files`: agente, key, método, ruta, tabla, id del registro y hora.
- Consulta del registro por agente, recurso, registro, operación y fecha: `GET /auth/agent-keys/writes` (solo sesión del dueño) y SQL documentado.
- Migración de la tabla nueva y revisión de ADR-035 (ADR-036).

### Fuera de alcance
- Columnas `created_by`/`updated_by` en las tablas de carrera y estado anterior/posterior de los valores.
- Escrituras de la cuenta de rol `agent` por contraseña y de la sesión del dueño (siguen sin registro).
- Interfaz en el Admin.
- Reconstruir el autor de registros anteriores.

## 3 · Requisitos

- **RF-001** Cada alta hecha con una API key vigente deja una fila en `agent_write_log` con `operation=create`, `resource` (tabla), `record_id` (id asignado), `agent_id` de la key en ese momento, `key_id`, `owner_id`, `method`, `request_path` (sin query) y `occurred_at` (UTC).
- **RF-002** Cada edición con key deja una fila `operation=update` solo si algún valor cambió; una edición sin cambio neto no deja fila.
- **RF-003** Cada baja con key deja una fila `operation=delete` con el id del registro borrado (la fila del log sobrevive al registro). Si una petición borra varios registros, deja una fila por cada uno.
- **RF-004** `POST /files` con key deja una fila `create` sobre `file_uploads`.
- **RF-005** Una petición que no cambia datos (lecturas, validación fallida, 404, 409 o `POST …/pdf`) no deja filas. La fila se confirma o se revierte con la escritura: nunca hay fila sin cambio ni cambio sin fila.
- **RF-006** Una escritura con la sesión del dueño (JWT) o con una cuenta de rol `agent` no deja filas (sin cambios respecto a hoy).
- **RF-007** `agent_id` queda como estaba en la key al escribir: reasignar o revocar la key después no reescribe el historial. Una key sin `agent_id` deja `agent_id` nulo y `key_id` informado.
- **RF-008** El log no guarda el valor de la key, su hash, ni valores del cuerpo de la petición.
- **RF-009** El contrato de `/career/*` y `/files` no cambia: mismas respuestas, mismos códigos.
- **RF-010** `GET /auth/agent-keys/writes` (solo sesión del dueño; una key responde 403) lista, del más reciente al más antiguo, las filas del dueño con filtros opcionales `agent_id`, `key_id`, `resource`, `record_id`, `operation`, `since` y paginación `skip`/`limit` (1–200, por defecto 50). Un dueño nunca ve filas de otro.
- **RF-011** Docs al día en el mismo commit (Art. 11), ADR-036 y revisión parcial anotada en ADR-032 y ADR-035.

## 4 · Criterios de aceptación

1. Crear, editar y borrar un `tag` con una key de agente `prueba` deja tres filas con `agent_id=prueba`, ids coherentes y el método de cada petición.
2. El mismo flujo con el JWT del dueño no deja filas.
3. `GET /auth/agent-keys/writes?agent_id=prueba` devuelve esas tres filas con la sesión del dueño y 403 con la key.
4. Ninguna columna del log contiene el valor de la key ni texto del cuerpo.
5. Producción: respaldo previo, migración, `/health` 200 y la prueba 1 repetida con una key temporal revocada al final.

## 5 · Decisiones

- **D-1 Evento de sesión, no middleware HTTP.** El registro sale de un `after_flush` de SQLAlchemy: ve cada fila realmente insertada, modificada o borrada (con su id ya asignado, incluidos los DELETE) y se escribe en la misma transacción. *Descartado:* un middleware ASGI que lea el cuerpo de la respuesta para obtener el id (registra intentos fallidos y queda fuera de la transacción) y un `created_by` en cada tabla (53 migraciones, no cubre DELETE).
- **D-2 Tabla propia `agent_write_log`**, no `audit_logs`: esta exige `user_id` FK, enum y valores antes/después (otro propósito, solo Bedrock) y no tiene columna indexada de agente.
- **D-3 Falla cerrada.** Si no se puede escribir el log, la escritura falla: la garantía es «toda escritura por key queda registrada».
- **D-4 Sin FK a `agent_api_keys`**: el historial debe sobrevivir a la key.
