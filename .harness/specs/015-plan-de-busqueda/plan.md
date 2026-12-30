---
titulo: "Plan — Plan de búsqueda de empleo"
tipo: plan
estado: approved
fecha: 2026-12-30
feature_id: "015"
spec: ./spec.md
---

# Plan técnico

- Modelo: `models/search_plan_parts.py` (tablas nuevas) y columnas en las existentes; migración idempotente
  (`init_db` puede haber creado ya las tablas nuevas).
- Reglas de escritura por recurso en `services/search_rules.py` (una clase base `WriteRules` con variantes),
  invocadas por `CareerRepository`, de modo que REST y agentes comparten la misma regla.
- Cálculo en `services/plan_progress.py`; rutas en `routes/career_plan.py`.
- Datos: `scripts/reconcile_search_plan.py`.
- Sin dependencias nuevas. Reversión: el código anterior funciona con el esquema nuevo (todo es aditivo);
  para deshacer datos se restaura el respaldo previo a la migración.

## Impacto en documentación

`docs/09-DECISIONS/038`, `cjhirashi-career-api/src/README.md`, `src/models/README.md`.
