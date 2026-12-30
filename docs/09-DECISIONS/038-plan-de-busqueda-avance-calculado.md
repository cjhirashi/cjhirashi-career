# ADR-038: El avance del plan de búsqueda se calcula desde lo registrado

## Estado

Aceptado — 2026-12-30 (diseño aprobado por el propietario).

## Contexto

Las metas vivían en un JSON libre, el avance se capturaba a mano y la etapa de una vacante se escribía en tres sitios. Los tableros de los agentes mostraban cifras que no salían de ningún registro.

## Decisión

- Metas, agenda, horas, empresas, revisiones y seguimientos son tablas propias (`plan_*`, `follow_ups`).
- El avance **no se guarda**: `services/plan_progress.py` lo calcula por semana (lunes a domingo, `America/Mexico_City`) y devuelve los ids de cada cifra. Cerrar una semana guarda una foto.
- La etapa se escribe en la postulación y la vacante la refleja.
- Las reglas de escritura viven en `services/search_rules.py` y las usa `CareerRepository`, así valen para la API y para los agentes.
- Los canales del plan son filas (`plan_channels`) y no párrafos: sus horas se suman y se comparan con la capacidad, que solo se avisa. La tabla semana a semana sale del resumen; la última semana absorbe un resto de menos de 4 días.
- Solo cuentan los mensajes enviados; la respuesta es `human_reply` (o una entrevista).
- Compatibilidad baja o falta de contacto marcan, no bloquean.
- Migración solo aditiva; la carga del plan y la conciliación de datos viejos son un guion aparte (`scripts/reconcile_search_plan.py`), en simulacro por omisión.
- *Descartado:* guardar contadores actualizados por disparadores (se desincronizan); deducir estados dudosos (quedan en una lista).

## Consecuencias

- Mover una vacante fuera de `not_applied` exige su postulación (422).
- Los campos viejos (`weekly_targets`, `primary_channels`, `target_*`, `status`, `source`) se conservan sin uso de cálculo.
- La respuesta histórica de `metrics/weekly` baja: ya no cuenta un cambio de estado como respuesta.

**Spec:** [`.harness/specs/015-plan-de-busqueda`](../../.harness/specs/015-plan-de-busqueda/spec.md)
