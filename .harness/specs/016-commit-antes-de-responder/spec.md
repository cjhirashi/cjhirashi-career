---
titulo: "La escritura se confirma antes de responder"
tipo: spec
estado: implemented
fecha: 2027-01-01
feature_id: "016"
anchor_mode: advisory
anchor_commit: null
covers:
  - .harness/specs/016-commit-antes-de-responder/**
  - cjhirashi-career-api/src/database.py
  - cjhirashi-career-api/requirements.txt
  - cjhirashi-career-api/tests/unit/test_commit_before_response.py
---

# 016 — La escritura se confirma antes de responder

## 1. Problema
Con FastAPI 0.104.1 la salida de `get_db` (el commit) corría después de enviar la
respuesta: un commit fallido se veía como éxito y una lectura inmediata podía traer
datos anteriores.

## 2. Requisitos
- **RF-001** Cuando una petición usa `get_db` y termina bien, el sistema DEBE confirmar la transacción antes de enviar la respuesta.
- **RF-002** Si la confirmación falla, el sistema DEBE responder 500 y revertir.
- **RF-003** Si la ruta rechaza la petición, el sistema DEBE revertir y responder su código.

## 3. Fuera de alcance
Quitar los `commit()` explícitos ya existentes; subir a FastAPI 0.118 o superior.

## 6. Decisiones y descartes
- Se fija `fastapi==0.106.0` (mismo Starlette y Pydantic): un solo punto.
- Desde 0.118 la salida vuelve a correr después de enviar; al subir de versión hay que
  usar `Depends(get_db, scope="function")` o equivalente. La prueba lo detecta.
- Descartado: `commit()` ruta por ruta; un middleware propio que confirme al enviar.
- Desde 0.106 las tareas en segundo plano no pueden usar la sesión de la petición
  (hoy ninguna lo hace).
