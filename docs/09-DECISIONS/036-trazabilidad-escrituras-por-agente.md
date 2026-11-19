# ADR-036: Trazabilidad por agente de las escrituras hechas con API key

## Estado

Aceptado — 2026-11-19 (orden del propietario, 00:48 CDMX). Revisa parcialmente la consecuencia «las escrituras por key no se auditan» del [ADR-035](035-api-keys-agentes-externos.md) y la nota equivalente del [ADR-032](032-agentes-externos-y-bedrock-fuera-de-operacion.md).

## Contexto

Con API keys el servidor autentica como el dueño: dos agentes que escriben con su propia key quedan indistinguibles. Las tablas de carrera no tienen `created_by` y `audit_logs` ya no recibe filas. El propietario pidió que cada escritura hecha con una key deje registrado el `agent_id` de esa key.

## Decisión

- Tabla `agent_write_log` (migración `b3c4d5e6f7a8`): una fila por registro creado, modificado o borrado con una key, con `agent_id` y `key_id` de la key al escribir, `owner_id`, método, ruta (sin query), tabla, id del registro y hora. Sin valores del cuerpo, sin la key ni su hash.
- El registro lo escribe un evento `after_flush` de SQLAlchemy (`services/agent_write_audit.py`) en la misma transacción que la escritura: ve las filas realmente cambiadas (con el id ya asignado y también las bajas) y se confirma o revierte con ellas. `middleware/auth.py` solo marca la sesión de la petición con la key; no hay cambios en las rutas de `/career/*` ni en `/files`.
- Falla cerrada: si no se puede escribir el log, la escritura falla.
- Consulta: `GET /auth/agent-keys/writes` (solo sesión del dueño) con filtros por agente, key, tabla, registro, operación y fecha; la misma información está en SQL sobre `agent_write_log`.
- *Descartado:* middleware HTTP que lea la respuesta para obtener el id (registra intentos fallidos y queda fuera de la transacción); `created_by`/`updated_by` en cada tabla de carrera (decenas de migraciones y no cubre las bajas); reutilizar `audit_logs` (exige `user_id`, enum y valores antes/después, y no tiene columna de agente indexada).

## Consecuencias

- Los registros escritos antes del 2026-11-19 quedan sin agente: no hay forma de reconstruirlo.
- Quedan fuera: las escrituras de la sesión del dueño (Admin) y de las cuentas de rol `agent` por contraseña; la UI del Admin para consultar el log.
- `agent_id` es una etiqueta de la key, no una identidad verificada: quien tenga la key escribe como ese agente. Reasignar el agente de una key no reescribe el historial.
- El log crece una fila por registro escrito por agente; sin purga automática.
- Una falla del log (p. ej. tabla ausente) hace fallar las escrituras con key: la migración se aplica antes de recrear la API.

**Spec:** [`.harness/specs/013-trazabilidad-escrituras-por-agente`](../../.harness/specs/013-trazabilidad-escrituras-por-agente/spec.md)
