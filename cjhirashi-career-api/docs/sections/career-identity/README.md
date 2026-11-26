# Carrera — Identidad Profesional

Recursos del dominio **Identidad Profesional**: datos personales de referencia, quién eres profesionalmente, qué sabes, qué has logrado y en qué proyectos has participado.

**Prefijo común:** `/career`  
**Tag OpenAPI:** `Career - Identity`  
**Auth:** JWT requerido en todos los endpoints

## Arquitectura

```mermaid
flowchart TB
    Admin[Admin Panel] --> Route[routes/career_identity.py]
    Route --> Factory[build_crud_router]
    Factory --> Schema[schemas/career_identity.py]
    Factory --> Repo[CareerRepository]
    Repo --> Models[13 modelos Identidad]
    Models --> PG[(PostgreSQL)]
```

---

## Archivos fuente

| Capa | Archivo |
|------|---------|
| Rutas | `src/routes/career_identity.py` |
| Schemas | `src/schemas/career_identity.py` |
| Factory CRUD | `src/routes/career_common.py` |
| Repositorio | `src/repositories/career_repository.py` |
| Modelos | `src/models/` (ver tabla abajo) |

---

## Recursos (13)

Cada fila expone el patrón CRUD estándar de 6 endpoints. Ver [infrastructure](../infrastructure/README.md).

| Resource key | Path | Modelo | Descripción |
|--------------|------|--------|-------------|
| `identity` | `/career/identity` | `Identity` | Perfil de identidad narrativa (singleton por usuario) |
| `competencies` | `/career/competencies` | `Competency` | Competencias y niveles |
| `certifications` | `/career/certifications` | `Certification` | Certificaciones |
| `target-roles` | `/career/target-roles` | `TargetRole` | Roles objetivo de carrera |
| `work-history` | `/career/work-history` | `WorkHistory` | Historial laboral |
| `achievements` | `/career/achievements` | `Achievement` | Logros profesionales |
| `projects` | `/career/projects` | `Project` | Proyectos del portafolio |

---

## Schemas Pydantic

Por recurso existen tres schemas:

- `{Entity}Create` — campos requeridos al crear
- `{Entity}Update` — campos opcionales al actualizar (`exclude_unset`)
- `{Entity}Response` — respuesta serializada (incluye `id` prefijado, timestamps)

Ejemplo para achievements:

```
AchievementCreate / AchievementUpdate / AchievementResponse
```

---

---

## Portal público

Estos recursos alimentan endpoints públicos (solo lectura):

| Recurso | Endpoint público |
|---------|------------------|
| `identity`, `work-history`, `competencies`, `certifications` | `GET /public/about` |
| `projects` | `GET /public/projects`, `/public/home` |
| `competencies` | Skills en home y about |

Filtrados por `PUBLIC_PORTAL_USER_ID`. Ver [public](../public/README.md).

---

## Ejemplo: listar logros

```bash
curl -s "http://localhost:8000/career/achievements?limit=10&sort_by=created_at&sort_dir=desc" \
  -H "Authorization: Bearer $TOKEN"
```

## Ejemplo: crear competencia

```bash
curl -s -X POST http://localhost:8000/career/competencies \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "FastAPI",
    "category": "Backend",
    "level": "expert",
    "years_experience": 3
  }'
```

---

## Notas

- **`identity`** suele ser un registro único por usuario (el Admin lo trata como singleton): tagline, bio y UVP.
- IDs devueltos siempre en formato prefijado (`ach-17`, `cmp-42`)

Ver también: [career-search](../career-search/README.md)
