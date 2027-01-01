# Tareas — 016

- [x] Prueba que falla con 0.104.1 (cubre RF-001, RF-002, RF-003)
- [x] Fijar `fastapi==0.106.0` (cubre RF-001, RF-002)
- [x] [doc] database.py, docs/01, ARCHITECTURE de la API

## Cobertura

| RF | Prueba | Estado |
|---|---|---|
| RF-001 | test_commit_happens_before_the_response | Pass |
| RF-002 | test_failed_commit_is_reported_as_error | Pass |
| RF-003 | test_rejected_request_is_rolled_back | Pass |
