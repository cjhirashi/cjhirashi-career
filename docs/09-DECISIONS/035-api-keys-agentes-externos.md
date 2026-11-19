# ADR-035: API keys de larga vida para agentes externos

## Estado

Aceptado — 2026-11-18 (orden del propietario). Complementa el [ADR-032](032-agentes-externos-y-bedrock-fuera-de-operacion.md): los agentes externos entran por la API con alcance de rol `agent`; ahora también pueden hacerlo con una API key.

## Contexto

Un agente externo entraba con usuario y contraseña de una cuenta de rol `agent` y un JWT que caduca. Synapse ya resuelve lo mismo con API keys creadas por el dueño desde su interfaz. El propietario pidió la misma mecánica en el Admin de career.

## Decisión

- Tabla `agent_api_keys` (migración `a0c1d2e3f4b5`): solo el hash SHA-256 de la key; el valor plano (`cjc_ak_` + 256 bits) se devuelve una única vez al crearla.
- `/auth/agent-keys` (crear, listar, reasignar agente, revocar) solo con la sesión del dueño.
- `middleware/auth.py` reconoce `Authorization: Bearer cjc_ak_…` y autentica como el dueño de la key con el **mismo alcance del rol `agent`**: `/career/*` y `POST /files`. Eso deja `/auth/agent-keys` cerrado a las keys sin código extra.
- Key inválida, revocada, mal formada o de dueño inactivo: mismo 401.
- Admin: página «API keys de agentes» (`/settings/agent-keys`) con la guía de conexión.
- Sin permisos por recurso, caducidad ni «administrador» (no existen en career). `agent_id` es solo una etiqueta de identidad.

## Consecuencias

- Las cuentas de agente por contraseña siguen funcionando; retirarlas o migrar la herramienta `career_api` es un paso aparte.
- ~~Las escrituras por key no se auditan~~ — revisado por el [ADR-036](036-trazabilidad-escrituras-por-agente.md): desde 2026-11-19 cada escritura con key deja una fila en `agent_write_log` con el `agent_id` de la key. Las del rol `agent` por contraseña siguen sin registro.
- Una key filtrada da acceso de escritura a los datos de carrera hasta que se revoque; la revocación es inmediata.
- `last_used_at` se actualiza en cada uso en modo mejor esfuerzo.

**Spec:** [`.harness/specs/012-api-keys-agentes-externos`](../../.harness/specs/012-api-keys-agentes-externos/spec.md)
