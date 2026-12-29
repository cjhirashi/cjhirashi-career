---
titulo: "Plan — Agentes por manifiesto"
tipo: plan
estado: implemented
fecha: 2026-12-28
feature_id: "014"
spec: ./spec.md
---

# Plan

1. `career_common`: registro `RESOURCE_SPECS` y funciones de escritura compartidas.
2. `files.store_upload` compartido; router `career_agent`.
3. Generador del manifiesto y archivo en `portfolio/public/.well-known/`.
4. Pruebas en Postgres desechable y con el cliente de Elbora sobre una copia.
5. Desplegar `api` y `portfolio`. Sin migración. Reversa: revertir el commit y recrear ambos.
