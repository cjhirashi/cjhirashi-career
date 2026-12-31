---
titulo: "Plan de búsqueda de empleo con avance calculado"
tipo: spec
estado: approved
fecha: 2026-12-30
feature_id: "015"
anchor_mode: advisory
anchor_commit: 8e10aa91
covers:
  - .harness/specs/015-plan-de-busqueda/**
  - cjhirashi-career-api/src/models/search_plan*.py
  - cjhirashi-career-api/src/services/plan_progress.py
  - cjhirashi-career-api/src/services/search_rules.py
  - cjhirashi-career-api/src/services/message_state.py
  - cjhirashi-career-api/src/services/search_calendar.py
  - cjhirashi-career-api/src/routes/career_plan.py
  - cjhirashi-career-api/src/schemas/career_plan.py
  - cjhirashi-career-api/scripts/reconcile_search_plan.py
  - cjhirashi-career-admin/src/pages/search/**
  - cjhirashi-career-admin/src/components/career/search/**
---

# Plan de búsqueda de empleo con avance calculado

Diseño aprobado por el propietario el 2026-12-30 (00:44 CDMX), nota «Diseño: plan de búsqueda de empleo en
cjhirashi-career» de la bóveda Proyectos (secciones 3, 4 y 6). Regla central: lo que se hace se registra una
vez; el avance se calcula. Semana de lunes a domingo en `America/Mexico_City`.

## Alcance

Fases 1 (modelo y migración aditiva) y 2 (API, cálculo semanal y agentes). Las pantallas (fase 3) y la
producción (fase 4) quedan fuera.

## Requisitos

- **RF-001** La migración solo agrega tablas y columnas; no borra ni renombra. Deja un solo plan
  `in_progress` por usuario (los demás pasan a `cancelled`, conservando sus textos).
- **RF-002** CRUD de metas, bloques de agenda, registro de horas, empresas del plan, semanas y seguimientos.
- **RF-003** `GET /career/search-plans/{id}/week` devuelve meta, real y los ids de cada métrica, agenda,
  horas, seguimientos, borradores y avisos.
- **RF-004** `GET .../summary` y `POST .../weeks/{lunes}/close` (guarda una foto de la semana).
- **RF-005** Solo cuentan los mensajes enviados; un borrador, un comentario o un acuse automático no cuentan.
- **RF-006** Postular con compatibilidad menor a la mínima o sin contacto se guarda y se marca; para la
  meta cuentan las de la mínima (60) o más.
- **RF-007** La etapa se escribe en la postulación y la vacante la refleja; mover una vacante fuera de
  `not_applied` sin postulación responde 422.
- **RF-008** `completion_percentage` se calcula; escribirlo no tiene efecto.
- **RF-009** `search_metrics_view` no duplica postulaciones, corta la semana en CDMX y cuenta como respuesta
  un `human_reply` o una entrevista.
- **RF-010** Los agentes leen y escriben todo lo anterior por la integración existente (manifiesto).
- **RF-011** Una referencia a un registro de otro usuario se rechaza.
- **RF-013** Los canales del plan y sus horas semanales son datos (`plan-channels`); si superan la capacidad se avisa
  sin corregir. El resumen lista todas las semanas del plan, con meta y real, y el total.
- **RF-014** El Admin tiene Mi semana, Vacantes, Networking e Historial (`/search/*`): cada cifra abre los registros
  que la forman; «Postular» y «Marcar enviado» solo anotan en Career, no envían nada a terceros; una vacante avanzada
  sin postulación no ofrece «Postular»; el alta de una vacante no pide etapa.
- **RF-012** La carga de `spl-5` y la conciliación son un guion repetible, en simulacro por omisión; no crea
  postulaciones (las 19 vacantes sin postulación esperan el visto bueno del propietario).
