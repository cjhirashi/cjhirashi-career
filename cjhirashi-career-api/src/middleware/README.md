# Paquete `middleware/`

Dependencias FastAPI de autenticación. No hay middleware ASGI extra: el JWT se resuelve con `Depends(get_current_user)` en cada router protegido.

## Arquitectura

```mermaid
flowchart LR
    Req[HTTP Request] --> Bearer[HTTPBearer]
    Bearer --> GCU[get_current_user]
    GCU --> AuthS[AuthService.decode_access_token]
    GCU --> DB[(PostgreSQL User)]
    GCU -->|401| Deny[HTTPException]
    GCU -->|OK| User[User is_active]
    User --> Route[router handler]
    Opt[get_optional_current_user] -.->|sin header| None[None]
```

---

### `auth.py` — Bearer JWT

Scheme `HTTPBearer()` lee `Authorization: Bearer <token>`.

| Función | Comportamiento |
|---------|----------------|
| `get_current_user` | Decodifica access token (`AuthService`), carga `User` por `sub`, exige `is_active`. 401 si falta token, firma inválida, usuario inexistente o inactivo. |
| `get_optional_current_user` | Igual pero retorna `None` sin header (rutas mixtas). |

`get_current_user` también acepta `Authorization: Bearer cjc_ak_…` (API key de agente, ADR-035): la resuelve con `AgentKeyService`, autentica como el dueño de la key y aplica el mismo alcance del rol `agent` (`/career/*` y `POST /files`, 403 fuera de él); inválida, mal formada o revocada → 401. En POST/PUT/PATCH/DELETE marca además la sesión con `start_agent_write_audit` para que cada cambio quede en `agent_write_log` con el agente de la key (ADR-036).

El `user_id` del token es el único origen de aislamiento: body y query nunca eligen el dueño de la fila.

### `__init__.py`

Marcador de paquete. Importar desde `middleware.auth`.
