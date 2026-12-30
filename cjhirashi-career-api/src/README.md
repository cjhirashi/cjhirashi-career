# Paquete `src/`

Código de la API REST FastAPI. Único escritor de PostgreSQL del ecosistema cjhirashi-career.

**Documentación HTTP:** [docs/sections/](../docs/sections/README.md) · **Arquitectura:** [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md)

## Arquitectura

```mermaid
flowchart LR
    HTTP[HTTP / SSE] --> App[app.py]
    App --> MW[middleware/ JWT]
    App --> Routes[routes/]
    Routes --> Schemas[schemas/ Pydantic]
    Routes --> Services[services/]
    Services --> Repos[repositories/]
    Repos --> Models[models/]
    Models --> PG[(PostgreSQL)]
    Services --> Ext[MinIO / GitHub]
    App --> Config[config.py]
    App --> DB[database.py]
```

---

## Módulos raíz

### `app.py` — Aplicación FastAPI

Punto de entrada de uvicorn (`uvicorn app:app`).

| Responsabilidad | Detalle |
|-----------------|---------|
| Lifecycle | `lifespan`: `init_db()`, `storage_service.ensure_bucket()` |
| CORS | Orígenes de Admin (8002) y Portal (8003) |
| Errores | `RequestValidationError` → 422; excepción no capturada → 500 |
| Routers | 18 routers de dominio (auth, career, files, public, …) |
| Sistema | `GET /health`, `GET /` |

### `config.py` — Settings

`Settings` (pydantic-settings) leído de `.env`. Singleton `settings`.

Agrupa: `DATABASE_URL`, JWT (`SECRET_KEY`, expiración), CORS, MinIO, PDF generator, rate limit y paginación.

### `database.py` — SQLAlchemy async

| Export | Uso |
|--------|-----|
| `engine` | Pool asyncpg (`pool_pre_ping`, size 10) |
| `AsyncSessionLocal` | Factory de sesiones |
| `Base` | Declarative base de todos los modelos |
| `get_db()` | Dependency FastAPI: commit/rollback por request |
| `init_db()` / `close_db()` | Crear tablas y cerrar pool al arrancar/apagar |

### `dependencies.py` — Inyección FastAPI

Re-exporta `get_current_user` y construye `get_user_repository(db)` para routers que no quieren importar repositorios a mano.

---

## Subpaquetes

| Paquete | README | Contenido |
|---------|--------|-----------|
| `routes/` | [routes/README.md](routes/README.md) | Endpoints HTTP/SSE |
| `services/` | [services/README.md](services/README.md) | Lógica de negocio e integraciones |
| `models/` | [models/README.md](models/README.md) | ORM SQLAlchemy |
| `schemas/` | [schemas/README.md](schemas/README.md) | Pydantic request/response |
| `repositories/` | [repositories/README.md](repositories/README.md) | Acceso a datos + aislamiento por usuario |
| `middleware/` | [middleware/README.md](middleware/README.md) | JWT Bearer |
| `utils/` | [utils/README.md](utils/README.md) | Constantes de dominio |

## Plan de búsqueda (spec 015)

El avance se calcula, no se guarda. `services/plan_progress.py` (cálculo), `services/search_rules.py` (reglas de escritura por recurso), `routes/career_plan.py`:

| Ruta | Devuelve |
|------|----------|
| `GET /career/search-plans/{id\|active}/week?start=` | meta, real e ids; agenda, horas, seguimientos, borradores, avisos |
| `GET /career/search-plans/{id\|active}/summary` | todas las semanas con meta y real (`figures`, `figures_total`), totales, canales con horas y conversión |
| `POST /career/search-plans/{id\|active}/weeks/{lunes}/close` | cierra la semana con su foto |

Los canales del plan y sus horas semanales son registros `plan-channels`; si suman más que `weekly_capacity_hours` se avisa (`channels_over_capacity`), sin corregirlo. La última semana absorbe un resto de menos de 4 días del periodo.

CRUD: `plan-goals`, `plan-channels`, `plan-blocks`, `plan-block-logs`, `plan-companies`, `plan-weeks`, `follow-ups`. Carga de un plan aprobado y conciliación: `scripts/reconcile_search_plan.py --plan <id> --data <plan.json> --replaces <id>` (simulacro; `--apply` escribe). El JSON del plan es personal y vive fuera del repositorio.

Tests: [../tests/README.md](../tests/README.md) · Migraciones: [../alembic/README.md](../alembic/README.md)
