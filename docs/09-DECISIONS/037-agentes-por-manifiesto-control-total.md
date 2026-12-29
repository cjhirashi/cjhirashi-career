# ADR-037: Los agentes conectados por manifiesto controlan todo lo que su API key permite

## Estado

Aceptado — 2026-12-28 (orden del propietario).

## Contexto

Un cliente de agentes (Elbora) descubre las herramientas de un sistema en `/.well-known/agentes.json` y las llama con la API key del agente. Las keys ya acceden a `/career/*` y a la subida de archivos ([ADR-035](035-api-keys-agentes-externos.md)).

## Decisión

- El manifiesto ofrece todas las operaciones de `/career/*` y la subida de archivos, incluidas las que publican en el portafolio. No impone recursos de solo lectura.
- La frontera de permisos no cambia: la decide la API según la key. Borrar pide aprobación en el cliente.
- Herramientas genéricas (`career_*`, recurso por parámetro) sobre `/career/agent/*`, que adapta formato y tamaño de las respuestas y añade edición parcial de textos y subida de archivos por JSON.
- El manifiesto se genera con `cjhirashi-career-api/scripts/generate_agent_manifest.py` y lo sirve el portafolio en la raíz del dominio.
- *Descartado:* portafolio y blog en solo lectura (contradice la orden); una herramienta por recurso (el cliente admite 40).

## Consecuencias

- Un agente puede publicar o cambiar contenido público sin paso intermedio; queda el rastro por agente ([ADR-036](036-trazabilidad-escrituras-por-agente.md)).
- Una ruta nueva en `/career/*` obliga a regenerar o ampliar el manifiesto: lo exige una prueba.

**Spec:** [`.harness/specs/014-agentes-por-manifiesto`](../../.harness/specs/014-agentes-por-manifiesto/spec.md)
