# API REST — cjhirashi-career

API central del ecosistema cjhirashi-career. Orquesta autenticación JWT, CRUD de carrera profesional (≈48 recursos bajo `/career`), Agent Bedrock (harness local), PDF, archivos (MinIO), analítica del portafolio, integraciones (GitHub) y endpoints públicos para el Portal. 294 operaciones HTTP, 60 modelos y 58 migraciones Alembic. El harness de agentes y Qdrant se retirarán de la API con la spec 009 (ADR-029; en curso, aún no aplicado).

**URL base (Docker interno):** `http://cjhirashi-career-api:8000`  
**URL base (local):** `http://localhost:8000`  
**OpenAPI interactivo:** `/docs`  
**Health check:** `/health`

## Arquitectura

```mermaid
flowchart TB
    subgraph Clientes["Clientes — net-cjhirashi-career"]
        Admin[Admin Panel :8002]
        Portal[Portal Público :8003]
    end

    subgraph API["cjhirashi-career-api :8000"]
        Routes[routes/]
        Services[services/]
        Repos[repositories/]
        Models[models/]
        Routes --> Services --> Repos --> Models
    end

    PG[(PostgreSQL)]
    MinIO[(MinIO)]
    AWS[AWS Bedrock]

    Admin -->|JWT| Routes
    Portal -->|/public sin auth| Routes
    Models --> PG
    Services --> MinIO
    Services --> AWS
```

---

## Consumidores

| Cliente | Acceso | Autenticación |
|---------|--------|---------------|
| Admin Panel | Lectura/escritura | JWT Bearer |
| Portal Público | Solo lectura vía `/public/*` | Ninguna |

La API **no se expone directamente a Internet**. Solo es accesible desde la red Docker `net-cjhirashi-career`; el portal y el Admin la llaman por `/api/` y ella recibe las rutas sin ese prefijo.

---

## Mapa de secciones

Cada dominio tiene su README detallado en [`docs/sections/`](docs/sections/README.md):

| Sección | Prefijo | README |
|---------|---------|--------|
| Autenticación | `/auth` | [auth](docs/sections/auth/README.md) |
| Carrera — Identidad | `/career/*` | [career-identity](docs/sections/career-identity/README.md) |
| Carrera — Búsqueda | `/career/*` | [career-search](docs/sections/career-search/README.md) |
| Carrera — Presencia digital | `/career/*` | [career-digital](docs/sections/career-digital/README.md) |
| Carrera — Métricas | `/career/metrics` | [career-metrics](docs/sections/career-metrics/README.md) |
| Agent Bedrock | `/bedrock` | bedrock (retirado, ADR-033) |
| Tareas del agente | `/agent-tasks` | [bedrock-tasks](docs/sections/bedrock-tasks/README.md) |
| Plantillas PDF | `/pdf-templates` | [pdf-templates](docs/sections/pdf-templates/README.md) |
| Estilos PDF | `/pdf-template-styles` | [pdf-template-styles](docs/sections/pdf-template-styles/README.md) |
| Archivos (MinIO) | `/files` | [files](docs/sections/files/README.md) |
| Portal público | `/public`, `/events` | [public](docs/sections/public/README.md) |
| Analítica del portafolio | `/career/portal-*` | [portal-analytics](docs/sections/portal-analytics/README.md) |
| Infraestructura compartida | — | [infrastructure](docs/sections/infrastructure/README.md) |

---

## Inicio rápido

```bash
cd cjhirashi-career-api/
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
cd src/
uvicorn app:app --reload --host 0.0.0.0 --port 8000
```

Ver [docs/SETUP.md](docs/SETUP.md) para Docker, migraciones Alembic y variables de entorno.

---

## Autenticación (resumen)

1. `POST /auth/login` → `access_token` + `refresh_token`
2. Incluir en peticiones protegidas: `Authorization: Bearer <access_token>`
3. Renovar con `POST /auth/refresh` cuando expire el access token

Detalle completo: [docs/sections/auth/README.md](docs/sections/auth/README.md)

---

## Patrón CRUD de carrera (resumen)

La mayoría de recursos de carrera usan el factory `build_crud_router` (`routes/career_common.py`):

```
GET    /career/{resource}           → listar (paginado, búsqueda, orden)
GET    /career/{resource}/count     → contar
GET    /career/{resource}/{id}      → obtener uno
POST   /career/{resource}           → crear
PUT    /career/{resource}/{id}      → actualizar
DELETE /career/{resource}/{id}      → eliminar
```

Los IDs usan prefijos por tabla (`ach-17`, `vac-5`, `usr-1`). Todos los endpoints requieren JWT y filtran por `user_id` del token.

Detalle: [docs/sections/infrastructure/README.md](docs/sections/infrastructure/README.md)

## Agentes por manifiesto

Los agentes conectados por dominio (Elbora) descubren sus herramientas en `https://cjhirashi.com/.well-known/agentes.json` y usan su API key. Cubren todo `/career/*` y la subida de archivos (spec 014, ADR-037).

| Ruta | Uso |
|---|---|
| `GET /career/agent/identity` | Comprueba la credencial |
| `GET /career/agent/fields` · `/records` · `/record` | Campos, listado paginado por tamaño (`next_skip`) y registro con textos largos por tramos |
| `POST` · `PUT` · `DELETE /career/agent/write` | Alta, edición y baja de cualquier recurso (campos en `data`) |
| `PATCH /career/agent/text` | Cambia un fragmento (`find`/`replace`) o añade (`append`) |
| `POST /career/agent/files` | Sube un archivo enviado como JSON |

Tras añadir o quitar rutas o recursos: `python scripts/generate_agent_manifest.py` (la prueba `test_career_agent.py` falla si el manifiesto no coincide).

---

## Código fuente (`src/`)

Cada paquete Python describe **qué hace cada módulo** (no el contrato HTTP):

| Paquete | README |
|---------|--------|
| Raíz (`app.py`, `config.py`, `database.py`) | [src/README.md](src/README.md) |
| `routes/` | [src/routes/README.md](src/routes/README.md) |
| `services/` | [src/services/README.md](src/services/README.md) |
| `services/bedrock/` | src/services/bedrock/README.md (retirado, ADR-033) |
| `models/` | [src/models/README.md](src/models/README.md) |
| `schemas/` | [src/schemas/README.md](src/schemas/README.md) |
| `repositories/` | [src/repositories/README.md](src/repositories/README.md) |
| `middleware/` | [src/middleware/README.md](src/middleware/README.md) |
| `utils/` | [src/utils/README.md](src/utils/README.md) |
| Tests | [tests/README.md](tests/README.md) |
| Migraciones Alembic | [alembic/README.md](alembic/README.md) |

---

## Documentación adicional

| Documento | Contenido |
|-----------|-----------|
| [docs/README.md](docs/README.md) | Índice completo de documentación |
| [docs/API.md](docs/API.md) | Referencia rápida de todos los endpoints |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Capas Routes → Services → Repositories → Models |
| [docs/DATABASE.md](docs/DATABASE.md) | Esquema PostgreSQL |
| [docs/SECURITY.md](docs/SECURITY.md) | JWT, aislamiento por usuario, CORS |
| [docs/TESTING.md](docs/TESTING.md) | Estrategia y ejecución de tests |
| [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) | Problemas frecuentes |

---

**Última actualización:** 2026-11-05  
**Versión:** ver `settings.APP_VERSION` en `src/config.py`
