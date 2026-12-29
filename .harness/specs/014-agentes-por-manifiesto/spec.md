---
titulo: "Control total de Career desde agentes conectados por manifiesto"
tipo: spec
estado: implemented
fecha: 2026-12-28
feature_id: "014"
anchor_mode: advisory
anchor_commit: null
covers:
  - .harness/specs/014-agentes-por-manifiesto/**
  - cjhirashi-career-api/src/routes/career_agent.py
  - cjhirashi-career-api/scripts/generate_agent_manifest.py
  - cjhirashi-career-api/tests/unit/test_career_agent.py
  - cjhirashi-career-portfolio/public/.well-known/agentes.json
---

# Control total de Career desde agentes conectados por manifiesto

## 1 · Contexto

Elbora conecta un sistema propio por su dominio: descarga `/.well-known/agentes.json` y ofrece sus herramientas a cada agente con la API key de ese agente. Orden del propietario: «No quiero que limites las integraciones, los agentes deberán poder controlar totalmente analytics y career».

## 2 · Alcance

### En alcance
Todo lo que una API key de agente ya puede hacer: cada ruta de `/career/*` y la subida de archivos.

### Fuera de alcance (la key lo tiene prohibido; no se amplía)
- Cuenta, sesión, usuarios y claves (`/auth/*`).
- Listar, descargar, cambiar visibilidad o borrar archivos (`/files`, salvo subir).
- Plantillas y estilos PDF (`/pdf-templates`, `/pdf-template-styles`), tareas de agente (`/agent-tasks`), notificaciones, reportes de error.
- `/public/*` y `/events/*`: son del visitante, no de un agente.
- Sin ruta que lo permita: crear `contact-messages`; escribir `portal-sites`, `-visitors`, `-visits`, `-events`, `-daily`.

## 3 · Requisitos

- **RF-001** El manifiesto se publica como JSON en la raíz del dominio, lo genera un script desde el código, no lleva datos personales y cubre todas las operaciones de `/career/*` (una ruta nueva sin cubrir hace fallar la prueba).
- **RF-002** Todo recurso editable se puede listar, leer, crear (salvo `contact-messages`), editar y borrar; no hay recursos de solo lectura impuestos por el manifiesto.
- **RF-003** `GET /career/agent/identity` responde 200 con una key válida y 401 con una inválida; la key sigue sin alcanzar cuenta ni administración de archivos.
- **RF-004** Publicar y despublicar es editar campos (`status`, `published_at`, destacados); toda escritura queda en `agent_write_log`.
- **RF-005** Campos desconocidos, inválidos o con la marca de recorte se rechazan con 422.
- **RF-006** Las respuestas caben en el cliente (60 000 caracteres): listados paginados por tamaño (`next_skip`), textos largos por tramos y edición parcial sin reenviar el campo.
- **RF-007** Los agentes suben archivos enviando JSON (texto o base64), con las mismas reglas que `POST /files`.

## 4 · Criterios de aceptación

1. El validador de Elbora acepta el manifiesto; solo borrar pide aprobación.
2. Con el cliente de Elbora, las 17 herramientas responden sin recortes sobre una copia de los datos.
3. `https://cjhirashi.com/.well-known/agentes.json` responde `application/json`; el portafolio sigue en 200.

## 5 · Decisiones

- **D-1 Adaptador `/career/agent/*` más lecturas directas.** El cliente manda el recurso como argumento y los campos dentro de `data`; el adaptador reutiliza las mismas funciones de alta, edición y baja que el CRUD (`career_common`).
- **D-2 La frontera es la key, no el manifiesto.** El cliente no valida los `enum`; lo prohibido lo niega `middleware/auth.py`.
- **D-3 Manifiesto estático en el portafolio**, generado y versionado: es el único servicio que responde en la raíz del dominio.
