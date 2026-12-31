---
titulo: "Tasks — Plan de búsqueda de empleo"
tipo: tasks
estado: in_progress
fecha: 2026-12-30
feature_id: "015"
spec: ./spec.md
plan: ./plan.md
---

# Tareas

- [x] F1 Modelo, migración aditiva y ensayo sobre copia.
- [x] F1 Guion de carga y conciliación, ensayado sobre copia.
- [x] F2 Cálculo semanal, API, herramientas de agente y manifiesto.
- [x] F2 Canales con horas y resumen con todas las semanas.
- [x] Docs (Art. 11): ADR-038, READMEs.
- [x] F3 Vista del registro de un plan (maqueta aprobada) y dashboard parte 2.
- [x] F3 Resto de pantallas: Mi semana, Vacantes, Networking, Historial.
- [x] F4 Respaldo, migración y guion en producción, despliegue y prueba con el agente (antes que F3, sin pantallas).

## Cobertura

Pruebas en `tests/unit/test_search_plan_progress.py` (PT) y `tests/unit/test_career_agent.py` (CA).

| RF | Tareas | Test(s) | Estado |
|----|--------|---------|--------|
| RF-001 | F1 | PT `migration_*`; ensayo sobre copia | Pass |
| RF-002 | F2 | PT `one_active_plan_*`, `agenda_*` | Pass |
| RF-003 | F2 | PT `registering_*`, `weeks_cut_*` | Pass |
| RF-004 | F2 | PT `agenda_hours_follow_ups_*` | Pass |
| RF-005 | F2 | PT `registering_*`, `contact_message_state_*` | Pass |
| RF-006 | F2 | PT `registering_*` | Pass |
| RF-007 | F2 | PT `stage_is_written_*` | Pass |
| RF-008 | F2 | PT `one_active_plan_*` | Pass |
| RF-009 | F1 | PT `weekly_view_*`, `application_message_kind` | Pass |
| RF-010 | F2 | CA (manifiesto y cobertura de rutas) | Pass |
| RF-011 | F2 | PT `records_of_another_user_*` | Pass |
| RF-012 | F1 | PT `reconcile_*`; ensayo sobre copia | Pass |
| RF-013 | F2 | PT `plan_weeks_*`, `summary_lists_every_week_*` | Pass |
| RF-014 | F3 | `SearchPages.test.tsx` (admin); revisión en Chromium | Pass |
