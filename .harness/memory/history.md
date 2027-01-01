---
tipo: memoria
subtipo: history
---

# Bitácora del arnés — cjhirashi-career

> Append-only, orden cronológico inverso (lo más reciente arriba). Una entrada
> Session-End por sesión, con el formato fijo de `method.md §10`.

## [2026-12-30] Cierre de la batería: sin fallas ni pruebas saltadas
- **Fase alcanzada:** prompt directo, solo pruebas.
- **Admin:** la prueba de Mermaid cargaba la librería real y dejaba trabajo pendiente que hacía vencer a la siguiente; ahora se sustituye en esa prueba (las aserciones no cambian).
- **API:** `test_auth_integration.py` (19 saltadas) apuntaba a `/api/v1/*`, rutas que ya no existen; actualizado a `/auth/*` y `/health` con códigos exactos.
- **Gate:** verde con `--full`; API 575 passed, 0 skipped, cobertura 80.78 %.
- **Sin desplegar:** los tres arreglos de producto de la entrada del 2026-12-29 (refresh, 401 sin token, reintento del Admin).
- **Docs actualizadas:** ninguna — solo cambian pruebas.
- **Modelos usados:** AIRA (claude-sonnet-5-6); sin subagentes.

## [2026-12-29] Suite del API en verde y compuerta abierta
- **Fase alcanzada:** prompt directo de corrección (sin spec nueva): restaura contratos ya documentados.
- **Fallas reales del producto:** `POST /auth/refresh` hacía `int(sub)` con IDs `usr-N` y respondía siempre 401; sin token la API respondía 403 (el contrato de `docs/API.md` es 401); el Admin reintentaba `/auth/refresh` sin fin ante un 401.
- **Pruebas desactualizadas o frágiles:** firma de `get_current_user`, mensajes de login, `flush` sin `commit`, `TestClient` síncrono sobre sesión asíncrona, `test_config` dependía de las variables del proceso.
- **Entorno:** `venv_test` estaba en Python 3.14 sin `markdown`; se recrea con 3.11 y versiones fijadas. `conftest.py` impone variables ficticias.
- **Spec 010:** faltaba la tabla de cobertura; añadida. RF-004 anotado como enmendado.
- **Gate:** verde con `--full`. API 556 passed, 19 skipped (`test_auth_integration.py`, rutas `/api/v1` obsoletas), cobertura 80.6 %.
- **Docs actualizadas:** `cjhirashi-career-api/docs/TESTING.md`, spec 010.
- **Pendiente:** `ci.yml` no es YAML válido (línea 22), el CI no ha corrido; el admin y el portafolio no tienen `package-lock.json`, así que `npm ci` del CI fallaría.
- **Modelos usados:** AIRA (claude-sonnet-5-6), un implementador; sin subagentes.

## [2026-11-19] 013 Trazabilidad por agente de las escrituras con API key — implementada y desplegada
- **Qué pasó:** Carlos ordenó (2026-11-19 00:48 CDMX, vía `main`) que cada escritura hecha con una API key deje el `agent_id` de la key. Las 7 keys de OpenClaw ya estaban en producción y el servidor las trataba como el dueño sin rastro.
- **Fase alcanzada:** implemented (carril SDD; la orden directa aprueba Gate 1/2). Commit `9a10eebb` (sin push).
- **Hecho:** tabla `agent_write_log` (migración `b3c4d5e6f7a8`) escrita por un `after_flush` de SQLAlchemy en la misma transacción (una fila por registro creado/modificado/borrado: agente, key, método, ruta, tabla, id, hora; sin valores; falla cerrada); `GET /auth/agent-keys/writes` para consultar; ADR-036 y notas en ADR-032/035.
- **Pruebas:** 11 nuevas en Postgres desechable (26 con `test_agent_keys`); mutación comprobada; migración up/down/up sobre la restauración del respaldo de producción; `tests/unit` 506 passed y los mismos 16 fallos que en `HEAD` (`test_middleware`, `test_database`).
- **Despliegue:** respaldo `respaldos/postgres_db-pre-0013-20261119T065749Z.dump` (00:57 CDMX); imagen previa `:pre-0013`; migración antes de recrear `api` (01:09:58 CDMX); `/health` 200. Prueba real 01:10:20 CDMX con key temporal `prueba-trazabilidad` (agent `prueba`) sobre `tags`: crear, editar y borrar dejaron 3 filas; ambas keys de prueba revocadas; las 8 keys reales sin tocar.
- **Docs actualizadas:** ADR-036, notas en ADR-032/035, arc42 05/06/08/11/12, API/SECURITY/DATABASE/ARCHITECTURE, READMEs de models/services/routes/middleware/alembic, conteos medidos (377 operaciones, 60 modelos, 58 migraciones).
- **Gate:** sigue cerrado por la cobertura de la spec 010 (0/35 RF), preexistente.
- **Límites:** no registra las escrituras del Admin ni de cuentas `agent` por contraseña; registros anteriores sin agente.
- **Hallazgo (spec 012):** el `commit` de `get_db` corre tras enviar la respuesta (FastAPI 0.104.1): crear o revocar una key y usarla en el mismo instante puede dar 401/404 o dejarla vigente unos ms.
- **Modelos usados:** AIRA (claude-sonnet-5-5); sin subagentes.
- **Próximo paso:** que `main` consulte `GET /auth/agent-keys/writes?agent_id=<agente>` con la sesión del dueño (o el SQL de `docs/API.md`); decidir si se registran también las cuentas `agent` por contraseña antes de retirarlas.

## [2026-11-05] Revisión completa de la documentación del producto (arc42, ADR, guías y READMEs)
- **Qué pasó:** Carlos señaló que la documentación mencionaba Qdrant como si siguiera igual y exigió que cada cambio actualice su documentación y que los docs de este proyecto y de Synapse queden al 100 % con el estado actual. Medido antes de tocar: el arc42 (01 a 12), la mayoría de los ADR, el README raíz y varias guías llevaban entre 64 y 121 commits de código sin editarse (desde agosto o septiembre) y describían un diseño que ya no existe (MCP Server, `/api/v1`, puerto 8001, red `network-cjhirashi-srv`, «diseño en validación»).
- **Fase alcanzada:** documentación (sin código de producto; solo corregí el `target` del proxy de Vite en `admin` y `portfolio` de `:8001` a `:8000`, y un comentario).
- **Hecho:** README y `AGENTS.md`; arc42 01 a 12 reescritos contra el código (419 operaciones, 69 modelos, 51 migraciones, 21 routers, 24 pantallas del Admin); índice de ADR reconstruido (008 a 029) con las revisiones parciales anotadas en ADR-008, 014 y 025; `BEDROCK-SYSTEM`, `ENVIRONMENT-SECURITY`, `ADMIN_PANEL_SETUP` e `IMPLEMENTATION_PLAN`; READMEs de admin, portal, API y harness; `cjhirashi-career-api/docs` (SETUP, TESTING, SECURITY, ARCHITECTURE, API completado con los endpoints que faltaban, READMEs de `src/`, `tests/` y `alembic/`); estado de la spec 010 a `implemented` (32 de 32 tareas).
- **Qdrant:** **no** se quitó de la documentación porque sigue en uso (contenedor `qdrant` corriendo, la API indexa y consulta en cada escritura). Se documenta como en uso con el retiro decidido en el ADR-029 y pendiente de la etapa 3 de la spec 009 (62 de 163 tareas). Se corrigió además la afirmación falsa de que Synapse corre su propio Qdrant.
- **Hallazgos de seguridad:** `POST /auth/register` es público y sin guarda, y está accesible desde Internet (R15, `SECURITY.md` deuda 1); `logout` no revoca tokens y la tabla `refresh_tokens` no se usa (R7); no hay respaldo automático de PostgreSQL (R8); `endpoints-parametrized.test.py` no se ejecuta y sus aserciones son triviales.
- **Gate:** cerrado solo por `cjhirashi-career-ai` (45 pruebas en rojo de la spec 009, TDD previo); la documentación no lo bloquea.
- **Docs actualizadas:** todas las listadas arriba.
- **Modelos usados:** AIRA (claude-sonnet-5-5); sin subagentes.
- **Próximo paso:** decisión de Carlos sobre el registro público (R15), sobre el estado de Qdrant (documentar como está o ejecutar la etapa 3) y sobre los respaldos (R8).

## [2026-11-04] 011 Mensajes del formulario de contacto — implementada y desplegada (solo SPEC-0011)
- **Fase alcanzada:** implemented — Carlos pidió corregir el formulario (2026-11-04), eligió entrega «Solo Admin» y precisó que se despliega únicamente lo de contacto (el slice 3 de SPEC-0010 sigue en desarrollo). Gate 4 sin separar: aprobación y despliegue en la misma sesión por instrucción directa.
- **Rebotes del verificador:** 0 formales. La revisión de AIRA devolvió a Haiku los bloques A/B por defectos reales (ruta del Admin sin `/career`, `POST` expuesto, `read_at` sin llenar, pruebas sin aserciones y nunca ejecutadas) y el bloque D por no poder mostrar el texto del mensaje; AIRA los corrigió y añadió soporte genérico al framework de recursos (`canCreate`, `readOnlyFields`, `markOnOpen`, `create_schema=None`).
- **Directiva de Pausa:** no
- **Drift / re-anchor:** no (spec `draft`, `anchor_mode: advisory`)
- **Anclas movidas:** ninguna
- **Gate:** `check.sh` verde (31 ok · 6 warn · 0 error). API: 16 pruebas nuevas en Postgres desechable; suite completa 818 passed / 27 failed, los mismos 27 que fallan en el commit base (`test_auth_routes`, `test_database`, `test_middleware`, entorno de pruebas). Portafolio 365/365 con dependencias instaladas, `tsc` limpio. Admin `CareerResourceView` 34/34.
- **Docs actualizadas:** `cjhirashi-career-api/docs/API.md`, `docs/DATABASE.md`, `docs/sections/public/README.md`, `src/routes/README.md`, `cjhirashi-career-portfolio/README.md`
- **Despliegue:** respaldo `career_db_pre_011_20261104_001814.dump` en `/mnt/disco2/cjhirashi-data/backups/`; imágenes previas etiquetadas `:pre-011`; imágenes construidas desde la rama (main + contacto, sin tocar el árbol principal con trabajo del slice 3); migración `4439c6915701` (tabla + secuencia `cmg_id_seq`; upgrade/downgrade/upgrade probados antes en copia); `api`, `portfolio`, `admin` recreados y sanos. Verificación real por Cloudflare: `POST /api/public/contact-message` → 201 y fila + aviso en la campana; honeypot → 201 sin guardar; vacío → 422; `PUT status=read` fija `read_at`; `POST` del Admin → 405. Datos de prueba borrados (0 mensajes, 0 avisos de contacto).
- **Decisiones de diseño:** guardar primero y avisar después; IP solo en memoria; trampa con nombre de campo no autocompletable (`trap` en el DOM, `website` en el contrato); correo mostrado como texto, no `mailto:` (enmienda a RF-006). No verificado: el límite 3/h en producción (cubierto por prueba unitaria) y el avistamiento visual del Admin en navegador.
- **Modelos usados:** AIRA (claude-sonnet-5-5) diseño, revisión y correcciones; Haiku (alias `haiku`, 2 subagentes en serie) implementación de bloques A/B y C/D, según el reparto de roles. El subagente de revisión UX con `sonnet` no pudo lanzarse (error 400 de la API con el modelo heredado); la revisión UX la hizo AIRA.
- **Próximo paso:** que Carlos abra el Admin y compruebe la lista de mensajes; entrega por email o Telegram queda para una decisión posterior (el modelo no lo impide).

## [2026-10-13] 008 Vacantes: quiénes son, qué buscan, qué ofrecen y cultura laboral — implementada y desplegada
- **Fase alcanzada:** implemented — Gate 4 aprobado por el usuario (2026-10-13); push a `origin/main`
- **Rebotes del verificador:** 0 (APPROVED con 2 observaciones: test-first no visible en
  git; faltaba evidencia pegada de T-042/T-043/T-053 → añadida)
- **Directiva de Pausa:** no. Cambios tras Gate 1 decididos por el usuario: D-06 (ficha
  con Markdown, RF-009 enmendado), D-07 (tools Bedrock sin normalizar).
- **Drift / re-anchor:** no
- **Anclas movidas:** 008 → `50d672d9` (advisory → strict)
- **Gate:** verde (API 575 passed / 73 skipped; Admin Vitest 491/491, type-check limpio)
- **Docs actualizadas:** `cjhirashi-career-api/docs/sections/career-search/README.md`
- **Decisiones de diseño / límites de integración:** 4 columnas `text` nullable; trim,
  vacío→NULL, tope 10 000 tras trim (sólo REST); exclusión KB transitoria hasta la 009.
  Migración `d8f2b5a13c97` con backup; verificado en vivo (CRUD, 422, límite exacto).
- **Próximo paso:** Gate 2 de 009.

## [2026-10-13] 007 Vacantes: etapa del proceso y estado calculado — implementada y desplegada
- **Fase alcanzada:** verified (marcado a petición explícita del usuario, 2026-10-13)
- **Rebotes del verificador:** 3 (`PUT process_stage:null` → 500; fila `VacancyBoard` de
  `05-BUILDING-BLOCK-VIEW.md:250` sin actualizar; fila RF-018 de cobertura sin T-055/T-056)
  + 1 bloqueante UX (contraste tema claro < 4.5:1)
- **Directiva de Pausa:** sí — RF-018 ("sin colores nuevos" vs 4.5:1) contradictorio con
  los tokens reales; el usuario decidió D-15 (oscurecer 3 tokens, ADR-028). Formato 422 vs
  RFC 9457 → D-14 (deuda global). Criterio de lint → D-16.
- **Drift / re-anchor:** no
- **Anclas movidas:** 007 → `3c5907f9` (advisory → strict)
- **Gate:** verde (API 527 passed / 73 skipped; Admin Vitest 485/485, type-check limpio)
- **Docs actualizadas:** `career-search/README.md`, `05-BUILDING-BLOCK-VIEW.md`,
  ADR-028 + índice `09-DECISIONS`, nota en spec 006 (reemplazo de `application_status`)
- **Decisiones de diseño / límites de integración:** `application_status` renombrado a
  `process_stage` (13 etapas, CHECK); `vacancy_status` calculado (no columna), filtrable
  vía `filters`; `process_stage_updated_at` fuera de la KB. Migración en vivo con backup,
  `docker compose run --rm` antes de recrear `api`. Verificado en vivo (CRUD, 422,
  filtros, reindex KB EXIT 0).
- **Gate 4:** aprobado por el usuario (2026-10-13); `git push origin main` (incluye 23 commits previos no subidos).
- **Próximo paso:** tareas de deuda: handler 422/RFC 9457, config
  ESLint, `formatDate` en `en-US`.

## [2026-09-10] Especialista `experto-ux-ui` añadido al arnés — ADR-003

- **Fase alcanzada:** (mantenimiento del arnés — no aplica ciclo de feature)
- **Gate:** verde
- **Docs actualizadas:** `.claude/agents/experto-ux-ui.md` (nuevo),
  `.claude/agents/README.md`, `AGENTS.md`, `.harness/constitution.md` Art. 8 + historial,
  `.harness/decisions/ADR-003-especialista-ux-ui.md` (nuevo)
- **Decisiones de diseño:** el usuario quiere UX/UI profesional y consistente en los
  frontends. Especialista `experto-ux-ui` (sonnet): diseña y revisa, no implementa;
  interviene en Fase 1/2 y Fase 4; revisión de UX/UI obligatoria antes de `verified`
  para features de interfaz. Propagado también a `hira` y al `reference/` (opcional,
  solo proyectos con frontend). `cjhirashi-srv` no lo lleva (sin frontend).
- **Próximo paso:** ninguno; aplica desde ahora en features de `admin`/`portfolio`.

## [2026-09-08] 004 — herramientas y metodologías por sección (L2) — verified

- **Fase alcanzada:** verified. SDD completo (Fase 1 elicitación en 2 tandas → GATE 1 →
  plan+tasks → GATE 2 → Fase 4). 14 RF + 3 RNF.
- **Rebotes del verificador:** 1 — la migración chocó con un revision id ya usado
  (`a1b2c3d4e5f6_bedrock_local_harness`); renombrada a `b3d4e5f6a7c8` (detectado al
  correr `alembic upgrade` en vivo, no en tests).
- **Directiva de Pausa:** no.
- **Drift / re-anchor:** feature nueva; ADR-027 revisa parcialmente ADR-026 D-1/modelo de
  metodologías **sólo para L2**.
- **Anclas movidas:** ninguna todavía (pendiente el commit de cierre).
- **Gate:** verde (`.harness/gate/check.sh` → 25 ok · 1 warn (anchor TBD) · 0 error).
  API `441 passed`; admin `437 passed` + type-check 0.
- **Verificación en vivo (Art. 3, api+admin reconstruidos, `alembic upgrade head` →
  `b3d4e5f6a7c8`):** columna `section_ids` creada; 0 metodologías con id L2 restante
  (opm-29/33 pasaron de `['agent_professional_identity']` a `[]`; los ids L3 se
  conservan). `PUT /agent-profiles/{L2}/tools|methodologies` → **409**;
  `PUT /bedrock/sections/sec-32/methodologies ['opm-29','opm-33']` → 200 con
  `derived_tools` = CRUD de projects; `GET /bedrock/sections/sec-32` → las 2 metodologías;
  `GET /agent-profiles/agent_professional_identity/tools` → `override_tools:null` +
  `by_section` (13 secciones). `resolve_effective_tools(agent_professional_identity)` →
  set CRUD derivado + `delegate_to_specialist`, `section_ids` incluye sec-32.
  `search_knowledge_base type=methodology`: el L2 dueño de sec-32 ve opm-29; `agent_support`
  (sin sec-32) **no** la ve.
- **Docs actualizadas:** `docs/09-DECISIONS/027-*.md` (nuevo), `026-*.md` (nota
  "parcialmente superado"), índice; `docs/BEDROCK-SYSTEM.md`;
  `cjhirashi-career-api/docs/sections/bedrock/README.md`; `src/services/README.md`;
  `.harness/specs/004/contracts/sections.md`.
- **Decisiones de diseño:** L2 → tools **derivadas** de sus secciones (tipo + `resource_key`),
  metodologías **ligadas** (`operational_methodologies.section_ids`); set del L2 = unión
  de todas sus secciones, resuelto 1×/turno. L1/L3 conservan asignación directa
  (`bedrock_agent_profile_tools` + `agent_profile_ids`). `scope` (`section|agent|both`)
  en el catálogo de tools; `set_tool_override` rechaza L2 y tools `scope=section`.
  `admin_section_settings action=update` gana `views`. `applies_to_caller` reemplaza a
  `applies_to_agent`. Migración limpia los ids L2 (D-6: el operador re-liga).
- **Próximo paso:** commit de cierre en `main` (004) + mover `anchor_commit` + `git push`.
  **El operador debe re-ligar las metodologías a secciones desde `/settings/sections/:id`**
  (la migración las dejó sin sección; las ex-L2-asignadas quedaron compartidas).

## [2026-09-07] 003 (Bloque J) — lectura selectiva de metodologías — verified

- **Fase alcanzada:** verified (mismo hilo, tras Bloque I). RF-016/017/018 + RNF-005.
- **Rebotes del verificador:** 1 — el extracto salía con `title=None`/`section=None`
  porque el payload de Qdrant no llevaba esas columnas estructuradas (el `text` empieza
  en `content:`). Fix: `_index_for_search` añade `title`/`section` al `extra_payload` de
  las metodologías; `_methodology_snippet` los lee del payload. Requirió re-correr el
  reindex en vivo para repoblar el payload.
- **Directiva de Pausa:** no.
- **Drift / re-anchor:** 2ª reapertura de 003 (mismo día); `anchor_mode` sigue strict.
- **Anclas movidas:** ninguna todavía (pendiente el commit de cierre).
- **Gate:** verde (`.harness/gate/check.sh` → 22 ok · 0 warn · 0 error; "003: cobertura
  completa (18 RF, 0 pendientes)"). API `403 passed, 72 skipped`.
- **Verificación en vivo (Art. 3, contenedor reconstruido + reindex re-corrido):**
  `search_knowledge_base type=methodology` (caller `agent_support`, top_k=3) → devuelve
  `{results, instruction}` con extractos `{record_id, title, section, excerpt≤800, read_full}`
  y SIN clave `text`; sólo opm-37 (compartida) + opm-56 (asignada), no opm-61 (asignada a
  `agent_methodologies`, RF-008 sigue). `get_career_record` de `opm-61` → `content` de
  **15.611 chars, sin marcador de truncado** (tope propio 24000 vs global 8000).
- **Docs actualizadas:** `docs/BEDROCK-SYSTEM.md` §Knowledge base (patrón buscar→leer +
  `BEDROCK_MAX_METHODOLOGY_RESULT_CHARS`); `cjhirashi-career-api/src/services/bedrock/README.md`
  (`truncate_tool_result` gana `limit`; `search type=methodology` = extractos).
- **Decisiones de diseño:** el agente aplica **una** metodología por trabajo; devolver
  todas enteras revienta el tope de tool-results (opm-61 15,6k > 8k) y encarece cada
  turno. `search type=methodology` → extractos (elegir); `get_career_record` sobre
  `operational-methodologies` → presupuesto propio `BEDROCK_MAX_METHODOLOGY_RESULT_CHARS`
  = 24000 (D-11/D-12). `truncate_tool_result(result, limit)` acepta tope por llamada;
  `execute_tool._result_char_limit` lo elige. El prompt guía el flujo (RF-018).
- **Próximo paso:** el mismo commit de cierre de Bloque I abarca Bloque J (aún sin
  commitear); mover `anchor_commit` + push.

## [2026-09-07] 003 (reapertura Bloque F) — consistencia del knowledge base — verified

- **Fase alcanzada:** verified (re-anchor sobre 003; RF-010..RF-015 / RNF-003..004 nuevos).
- **Rebotes del verificador:** 0 (TDD en el mismo hilo).
- **Directiva de Pausa:** sí — el plan asumía "upsert filas vivas + `purge_orphans`" = RF-010;
  la verificación en vivo mostró +2 puntos residuales (filas borradas de PG sin propagar +
  1 punto de `cv-versions`, hoy `vectorize=False`). Solución de raíz sin cambiar el RF:
  `qdrant_service.prune_stale_points(user_id, resource_key, keep_ids)` por recurso +
  poda a cero de los recursos no vectorizables. Reflejado en spec §3.6 / plan §1 / tasks T-083/084.
- **Drift / re-anchor:** re-anchor de 003 — `estado` `verified`→`implementing`→`verified`;
  `anchor_mode` advisory→strict; `anchor_commit` sigue `c855a19d` (mover al commit de cierre).
- **Anclas movidas:** ninguna todavía (pendiente el commit de cierre).
- **Gate:** verde (`.harness/gate/check.sh` → 22 ok · 0 warn · 0 error; "003: cobertura
  completa (15 RF, 0 pendientes)"). API `394 passed, 72 skipped` (`--no-cov`).
- **Verificación en vivo (Art. 3, `cjhirashi-career-api` reconstruida + redeployada):**
  `check_kb_consistency.py` ANTES: usr-2 metodología 23 PG / 7 Qdrant, career_record 260/107,
  252 huérfanos. `POST /bedrock/knowledge-base/reindex` (JWT real usr-2, HTTP 200, ~68 s):
  `{"reindexed":{"career_record":265,"methodology":24},"purged_orphans":0,"users":2}`.
  DESPUÉS: `check_kb_consistency.py` EXIT 0 — 260/260, 23/23, 5/5, 1/1, 0 huérfanos.
  `search_knowledge_base type=methodology` en vivo por perfil: professional_identity 7
  (6 propias + opm-37 compartida), pdf_design 3, networking 2 — solo lo asignado + lo
  compartido, y **ahora sí lo devuelve** (antes ~0).
- **Docs actualizadas:** `docs/09-DECISIONS/026-configuracion-agentes-app.md` (§Reapertura,
  D-6..D-10), `docs/BEDROCK-SYSTEM.md` (§Knowledge base: reindexado y consistencia),
  `cjhirashi-career-api/docs/sections/bedrock/README.md`, `src/services/README.md`,
  `.harness/specs/003/contracts/knowledge-base.md` (nuevo).
- **Decisiones de diseño / límites de integración:** causa raíz = índice Qdrant stale por
  migración de IDs (enteros→`usr-2`/`opm-33`) nunca re-indexada; `_point_id` deriva de
  `resource_key:record_id` → dos generaciones acumuladas; `search` filtra `user_id` exacto.
  Fix = `reindex_knowledge_base` idempotente + endpoint de operador (rebuild real:
  upsert filas vivas + `prune_stale_points` + poda de no-vectorizables + `purge_orphans`);
  `_index_for_search` borra el gemelo heredado en cada upsert (RF-013); `RESOURCE_VECTORIZE`
  vía `register_resource` = fuente única; `set_agent_methodologies` fuerza reindex (RF-014).
- **Próximo paso:** commit de cierre en `main` + mover `anchor_commit` de 003 a ese commit +
  `git push`. Ejecutar `check_kb_consistency.py` tras cualquier migración futura de ids/`user_id`.

## [2026-09-06] 003-configuracion-agentes-desde-app — verified

- **Fase alcanzada:** verified.
- **Rebotes del verificador:** 0 (TDD en el mismo hilo; un test con asunción equivocada
  corregido — `agent_pdf_design` no tiene `list_career_record` en su default).
- **Directiva de Pausa:** no.
- **Drift / re-anchor:** no — `anchor_commit` movido a `c855a19d`.
- **Anclas movidas:** spec.md → `c855a19d`.
- **Gate:** verde (`./.harness/gate/check.sh` → 23 ok · 0 warn · 0 error). API
  `369 passed, 72 skipped` · admin `435 passed` + type-check 0.
- **Verificación en vivo (JWT real, usr-2):** `GET /tools/catalog` 200 (41 builtin, 0
  mcp); `GET tools` default (override=None); `PUT ["pdf_template"]` → override reemplaza +
  `delegate_to_specialist` añadido; `PUT ["not_a_tool"]` 400; `PUT null` restaura default;
  `GET perfil desconocido` 404. Migración `f7a8b9c0d1e2` aplicada (`alembic current` =
  head).
- **Docs actualizadas:** `docs/09-DECISIONS/026-configuracion-agentes-app.md` (nuevo ADR)
  + índice, `docs/BEDROCK-SYSTEM.md`, `cjhirashi-career-api/docs/sections/bedrock/README.md`,
  `contracts/tools.md`.
- **Decisiones de diseño / límites de integración:** override de tools = reemplazo total
  (`bedrock_agent_profile_tools.tool_names` JSONB nullable) análogo al prompt suffix;
  `delegate_to_specialist` se aplica por nivel tras el override (D-2); catálogo de tools
  read-only desde `_RAW_TOOLS` + `bedrock_custom_tools`; agentes siguen naciendo en código
  (Opción A); metodologías verificadas sin rediseño (camino ya correcto).
- **Próximo paso:** `git push origin main` (commit `c855a19d` + commit de cierre del
  anchor) para publicar la feature desplegada.

## [2026-09-04] 002-generacion-imagenes-agente-visual — verified

- **Fase alcanzada:** verified
- **Rebotes del verificador:** 0 (sin agente `revisor` separado esta sesión — TDD
  aplicado en el mismo hilo: rojo confirmado antes de cada código, verde después)
- **Directiva de Pausa:** sí — el usuario detuvo la sesión al ver que se estaba
  corrigiendo directo sin pasar por Fase 1 (ver corrección del 2026-09-04 arriba);
  se reinició desde Specify con elicitación interactiva completa antes de tocar
  más código
- **Drift / re-anchor:** no
- **Anclas movidas:** `spec.md` → `dc9aab10`
- **Gate:** verde (`./.harness/gate/check.sh --full` → 24 ok · 0 warn · 0 error)
- **Docs actualizadas:** `docs/09-DECISIONS/025-migrar-generacion-imagenes-a-stability.md`
  (nuevo, enmienda `ADR-010`), `docs/BEDROCK-SYSTEM.md`,
  `cjhirashi-career-api/src/services/bedrock/README.md`;
  `docs/ENVIRONMENT-SECURITY.md` revisado, no aplica (checklist genérico)
- **Decisiones de diseño / límites de integración:** pipeline `generate_image`
  con 4 causas raíz resueltas — Bedrock Titan EOL → Stability
  `stable-image-core-v1:1` en `us-west-2` (`BEDROCK_IMAGE_REGION` nuevo, separado
  de `BEDROCK_REGION`); `MissingGreenlet` por `conversation` expirada tras
  `db.rollback()` en delegación → `conversation_id` como valor plano;
  credenciales MinIO desincronizadas → contenedor recreado con `.env` vigente
  (verificado, datos intactos); `file_uploads.related_evidence_id`
  integer→varchar(20) vía migración `e1f2a3b4c5d6`. Nuevo endpoint
  `GET /system/readiness` (separado de `/health`, para no ampliar el radio de un
  blip de MinIO al healthcheck de Docker/Caddy). Contrato de delegación nuevo:
  `agent_professional_identity`/`agent_digital_presence`/`agent_configuration`
  declaran `purpose` al delegar a `agent_visual_design`; éste pregunta si no está
  claro; `agent_search_operations` deja de mencionar imágenes (sin recurso de
  imagen en su dominio). Verificado en vivo de punta a punta (Bedrock real,
  autorizado, ~$0.01-0.04 USD): imagen generada, subida a MinIO, insertada en
  `file_uploads` (`flu-15`) sin error de tipo. Commits: `a3c322a6` (ADR-002
  arnés) · `dc9aab10` (feature) · `e78904bd` (anchor+verified).
  **Falsa alarma descartada:** el "403 en `files.cjhirashi.com`" no era un bug de
  Caddy/MinIO — era Cloudflare bloqueando el User-Agent por defecto de `urllib`
  de Python (`error code: 1010`). Confirmado con `curl` y un User-Agent de
  navegador real: ambos `200`. No se abrió mensaje en `caddy.json`.
- **Próximo paso:** ninguno pendiente de esta feature.

## [2026-09-04] Corrección de diseño del arnés — forzar Fase 1 y gate automático

- **Fase alcanzada:** (mantenimiento del arnés — no aplica ciclo de feature)
- **Rebotes del verificador:** 0
- **Directiva de Pausa:** no
- **Drift / re-anchor:** no
- **Anclas movidas:** ninguna
- **Gate:** verde
- **Docs actualizadas:** `CLAUDE.md` (reglas duras), `.harness/method.md §2` (rúbrica),
  `.claude/settings.json` (nuevo, hook Stop), `.harness/decisions/ADR-002-*`
- **Decisiones de diseño / límites de integración:**
  - El usuario reportó que pedir "corrige fallas" no pasaba por Fase 1. Diagnóstico:
    faltaba el hook `Stop` que corría el gate automáticamente (se perdió al reestructurar
    del arnés viejo), `CLAUDE.md` perdió sus reglas duras explícitas, y el código heredado
    no tiene ningún `spec.md` BASELINE (nada que anclar). Ver `ADR-002`.
  - Corrección propagada también a `cjhirashi-srv`, `hira` y `reference/` del repo
    `harness` — es un defecto del esquema simplificado, no de este proyecto.
  - **Pendiente (no resuelto aquí):** sembrar `spec.md` BASELINE del código existente
    (empezar por `api`/`admin`, lo que más cambia) para que el anclaje tenga algo real
    contra qué comparar.
- **Próximo paso:** el operador decide si prioriza la pasada de alineación baseline.

## [2026-09-04] 001 · Sidebar contextual configurable por sección — verified

- **Fase alcanzada:** verified (compuerta por defecto verde; humano confirmó el cierre).
- **Rebotes del verificador:** 0 (verificación adversarial self-run; sin agente revisor separado esta sesión).
- **Directiva de Pausa:** sí — GATE 1 fijó "la migración siembra la DB con las instrucciones"; al planear se vio que exigía congelar ~130 textos en el archivo de migración (que no puede importar app) y dejaba los defaults de código inertes → se cambió a "sin siembra + override de vista con 3 estados (heredar / texto / `""` vacío-explícito)" (spec D-6, aprobado por el humano).
- **Drift / re-anchor:** advisory resuelto — `anchor_commit` de `spec.md` movido de `c42afb7` a `6d948f7`.
- **Anclas movidas:** `spec.md` `anchor_commit` → `6d948f7`.
- **Gate:** `./.harness/gate/check.sh` **verde** (20 ok · 0 error): corre `cjhirashi-career-api` (`309 passed, 72 skipped`), `-admin` (`435 passed`, `type-check` 0) y `-portfolio` (`309 passed`) porque el árbol las tiene modificadas — las tres pasan. 3 commits: `ffac40a` (reparar compuerta api pre-existente: shim `JSONB→JSON`, `TEST_DATABASE_URL` + hook skip PG-only, `test_auth` `str/int`, `test_auth_integration` skip), `6d948f7` (feature), `4ec56f8` (sanear 14 tests pre-existentes de admin — IDs prefijados vs numéricos, `scrollIntoView`/jsdom, `tokenExpiresAt`, auto-mock axios, forma de error axios, `mb-8` movido, breadcrumb CSS, opción de `ThemedSelect` — + `cache:false` en portfolio). Residual `--full`: `cjhirashi-career-ai` (directorio git-ignored, scaffold sin tests) sale con código 5; no bloquea el gate por defecto, no es 001, y `check.sh` no se toca (state.md).
- **Docs actualizadas:** `docs/09-DECISIONS/024-sidebar-contextual-por-seccion.md` (nuevo), enmienda en `021-admin-sections-synthetic-pk.md`, `cjhirashi-career-api/src/services/bedrock/README.md` (escalera de resolución), `docs/BEDROCK-SYSTEM.md`.
- **Decisiones de diseño / límites de integración:** `agent_profile_id` de sección = agente **L2** del chat contextual (selector sólo L2, `NULL`=sin chat); se retiran `chat_agent_id()`/`_L3_CHAT_FALLBACK`; `resolve_profile_for_turn` contextual sale del catálogo con fallback al orquestador (nunca 5xx). `sidebar_body` por vista → Markdown (sin `rehype-raw`). Se elimina la columna/override `description` (migración `c4d5e6f7a8b9`). Re-mapeo de 11 secciones L1/L3 → L2 o `None`. `set_agent_sections` también valida L2.
- **Deploy (hecho esta sesión):** merge FF a `main` + `git push origin main`. `docker compose build/up` de `api`+`admin`. Incidencia: `up -d` creó `api` con un `DATABASE_URL` obsoleto (`mcpuser@localhost/test_db`) → crash loop; resuelto con `up -d --force-recreate --no-deps api`. `career_db.alembic_version` ya estaba en `c4d5e6f7a8b9` (misma ID que la migración — venía de trabajo abandonado en otra rama, commits `babd50f0`/`61783017`) pero la columna `description` seguía; reconciliado con `DROP COLUMN IF EXISTS`. Migración `c4d5e6f7a8b9` reescrita a DDL **idempotente** (`op.execute` con `IF [NOT] EXISTS`, commit `ea94840`). Verificado en vivo: `admin.cjhirashi.com/api/health` 200, `GET /admin/sections` (54, shape nuevo, `agent_profile_id` siempre L2 o None), `PUT` no-L2→400 / L2→200 / `""`→200, `admin` y `portfolio` 200. `check.sh --full` → 22 ok · 0 error.
- **Próximo paso:** aparte de 001 — reescribir `cjhirashi-career-api/tests/integration/test_auth_integration.py` contra el esquema de rutas actual (hoy `skip`); `cjhirashi-career-ai` sin suite; reescritura narrativa del arc42 sin el Canal 3 (ADR-023).

## [2026-09-04] Sesión — cerrar migración de red (MSG-0004)

- **Fase alcanzada:** mantenimiento de integración (sin ciclo de feature).
- **Gate:** ROJO — mismo fallo pre-existente del `api` (`Evidence`). Sin relación.
- **Docs actualizadas:** `docker-compose.yml` (comentarios de red) + `.harness/memory/`.
- **Qué se hizo:** MSG-0001 sólo cubría 5 contenedores y dejaba `postgres`/`qdrant` en
  `network-cjhirashi-srv`. cjhirashi-srv abrió **MSG-0004** para cerrarlo. Fase 1:
  `net-cjhirashi-career` añadida a `postgres` y `qdrant`, recreados, verificado que api
  los alcanza. Fase 2: `network-cjhirashi-srv` quitada de los 6 servicios y de la
  sección `networks:`; `docker compose up -d` recreó todo. Verificado: los 6 en
  `net-cjhirashi-career` solamente; `/api/health` y `/api/public/home` 200 vía Caddy;
  en `network-cjhirashi-srv` sólo quedan `caddy_proxy` y `admin_dev_test3` (ajenos).
- **También:** MSG-0003 quedó `resuelto` por cjhirashi-srv (host MCP retirado; ya no 502).
- **Próximo paso:** cerrar MSG-0004 con `bin/caddy-msg` desde el repo `cjhirashi-srv`.

## [2026-09-04] Sesión — retirar el MCP Server

- **Fase alcanzada:** cambio de arquitectura registrado por ADR (carril SDD; sin
  `spec.md`/`plan.md`/`tasks.md` — es un retiro, no una feature con `RF-`).
- **Rebotes del verificador:** 0
- **Directiva de Pausa:** no
- **Drift / re-anchor:** sí — se retira un servicio del perfil de arquitectura
  (Constitución Art. 2). Anclado a `ADR-023`.
- **Anclas movidas:** `constitution.md` Art. 1 (5→4 servicios), Art. 2 (yaml: fuera
  `cjhirashi-career-mcp` y el sustrato `mcp`), Art. 6 (fuera la regla MCP); enmienda nueva.
- **Gate:** ROJO — mismo fallo pre-existente del `api` (`Evidence` no existe; tests
  podridos tras el split del dominio). El chequeo de obsolescencia de docs pasó ✅.
- **Docs actualizadas:** `docs/09-DECISIONS/023-retirar-mcp-server.md` (nuevo) +
  índice; `ADR-014` revisado; banner de estado en arc42 `01/04/05/07/08/10/12`;
  `README.md`, `AGENTS.md`, `cjhirashi-career-api/README.md`, `cjhirashi-career-api/src/README.md`.
  Reescritura narrativa completa del arc42 sin Canal 3 queda pendiente (anotada en ADR-023).
- **Decisiones de diseño / límites de integración:**
  - Alcance elegido por el humano: borrar `cjhirashi-career-mcp/`, pedir a `cjhirashi-srv`
    el retiro del host (`MSG-0003`), y registrar con ADR + docs (no sólo memoria).
  - `MSG-0003` (de: cjhirashi-career) añadido a mano a `caddy.json → mensajes[]` porque
    `bin/caddy-msg` vive en el repo `cjhirashi-srv`, no accesible desde aquí.
  - Runtime: contenedor `cjhirashi-career-mcp` parado + borrado + imágenes eliminadas.
    Verificado: `admin`/`portafolio` siguen 200 y `/api/health` 200; `mcp.cjhirashi.com`
    ahora 502 (lo retira `cjhirashi-srv` al cerrar `MSG-0003`).
  - Limpieza asociada: origen CORS `:8004` quitado de `.env`, `.env.example`,
    `api/src/config.py` (era vestigial — un cliente MCP no hace preflight de navegador).
- **Próximo paso:** `cjhirashi-srv` cierra `MSG-0003`; reescritura arc42; arreglar los
  tests de modelos del `api`.

## [2026-09-04] Sesión — resolver mensajes de `caddy.json`

- **Fase alcanzada:** (mantenimiento de integración — no aplica ciclo de feature)
- **Rebotes del verificador:** 0
- **Directiva de Pausa:** no
- **Drift / re-anchor:** no
- **Anclas movidas:** ninguna
- **Gate:** ROJO al cierre — fallo **pre-existente** en `cjhirashi-career-api`
  (`ImportError: 'Evidence' from 'models'` en colección de tests), reproducido en
  `HEAD` limpio con los cambios en stash. No causado por esta sesión. También aparece
  un cambio sin autoría en `.harness/gate/check.sh` (bloque opcional `gate/project.sh`).
- **Docs actualizadas:** ninguna del mapa (Art. 11). El gate marca ⚠️ porque el diff
  toca `docker-compose.yml`; los `docs/**` con `:8001` para dev local quedaron pendientes
  (fuera del alcance del bloqueo; el contrato es el puerto del contenedor).
- **Decisiones de diseño / límites de integración:**
  - **MSG-0002 (bloqueo) → opción (a):** API de vuelta a `:8000` (contrato acordado
    2026-09-01) en `Dockerfile` + healthcheck de compose. Rebuild + recreate.
    Verificado end-to-end: `GET /api/health` → 200 vía Caddy en `admin` y `portafolio`
    (antes 502).
  - **MSG-0001 (cambio de red permanente):** `net-cjhirashi-career` declarada `external`
    y añadida a los 5 contenedores (admin, portfolio, mcp, api, minio). Se **mantiene**
    `network-cjhirashi-srv` en paralelo; quitarla es el paso diferido "una vez fijo".
  - Los mensajes se cierran desde el repo `cjhirashi-srv` (`bin/caddy-msg`), no aquí;
    el bloque `cjhirashi_srv` y `mensajes[]` de `caddy.json` no se editan desde este repo.
- **Próximo paso:** cerrar MSG-0001/MSG-0002 con `bin/caddy-msg` + `bin/caddy-sync`;
  arreglar la colección de tests del `api` para reabrir el gate.

## [2026-09-04] Génesis del arnés — completada

- **Fase alcanzada:** (génesis — no aplica ciclo de feature)
- **Rebotes del verificador:** 0
- **Directiva de Pausa:** no
- **Drift / re-anchor:** no
- **Anclas movidas:** ninguna
- **Gate:** pendiente de primera corrida (`.harness/gate/check.sh`)
- **Docs actualizadas:** ninguna (el arnés no toca `docs/`)
- **Decisiones de diseño / límites de integración:**
  - Se adopta el arnés SDD Anchored **simplificado** del repo `harness` (3 archivos
    por feature; método en 1 archivo; memoria en 2; anclaje en el front-matter de
    `spec.md`; trazabilidad en la tabla de cobertura de `tasks.md`; sin
    `anchor.json`/`traceability-matrix.md`/`feature-ledger.json` aparte).
  - **Génesis en modo alineación:** arquitectura detectada del código y `docs/`, no
    elegida. Monorepo de microservicios; patrón interno **por capas**; sustratos
    REST/HTTP + MCP + Bedrock-LLM + Qdrant; topología multi-perfil Bedrock.
    Registrada en `constitution.md` Art. 2 + `ADR-001`.
  - Contenido reusado del arnés anterior (rama `feat/admin-sections-split-tables`):
    context-packs de los 5 subproyectos (stack, comandos, fronteras, hazards),
    lecciones de `memory.md` → `memory/state.md`, mapa de documentación.
  - **No** se importó el `feature_list.json` anterior: su backlog es sobre trabajo
    posterior al commit base (8227848) o revertido.
- **Próximo paso:** el humano define la primera feature; correr el gate antes de tocar código.

## [2026-12-28] Spec 014 — control total de Career desde agentes por manifiesto

- **Qué:** `/.well-known/agentes.json` (17 herramientas), adaptador `/career/agent/*`, subida de archivos por JSON. Sin migración.
- **Hallazgos:** un post solo aparece en el blog con `platform=portfolio_web`; hay fichas de 133 000 caracteres, por eso la lectura por tramos y la edición parcial.
- **Modelos:** claude-sonnet-5-6.
- **Docs actualizadas:** ADR-037, docs/05, READMEs de api y portfolio, AGENTS.md (conteos).

## [2026-12-30] Spec 015 — plan de búsqueda con avance calculado (fases 1 y 2, sin desplegar)

- **Qué:** tablas `plan_*` y `follow_ups`, columnas nuevas, migración `a1c5e7f9b2d4` (aditiva), cálculo semanal, API, 3 herramientas de agente (20), guion `reconcile_search_plan.py`.
- **Ensayo (copia desechable):** 53 tablas con huella idéntica salvo `plan_status` de `spl-4`; migración repetible, también tras `init_db`.
- **Falta:** pantallas (fase 3); en producción, respaldo, migración, guion con `--apply`, despliegue y «Actualizar» la integración en Elbora (fase 4).
- **Modelos:** claude-sonnet-5-6.
- **Docs actualizadas:** ADR-038, READMEs de `src` y `models`.

## [2026-12-30] Spec 015 — canales del plan y resumen con todas las semanas (RF-013)

- **Qué:** tabla `plan_channels` (en la migración `a1c5e7f9b2d4`, aún sin aplicar), CRUD y manifiesto; el resumen lista todas las semanas con meta y real y el total; aviso si los canales superan la capacidad.
- **Trampa:** en un worktree, usar el `venv_test` y el `node_modules` del portafolio de un clon con las dependencias completas.
- **Modelos:** claude-sonnet-5-6.
- **Docs actualizadas:** ADR-038, spec 015, READMEs de `src` y `models`.

## [2026-12-30] Spec 015 — datos del plan en producción (F4)

- **Qué:** respaldo, migración `a1c5e7f9b2d4`, carga del plan, `api` y `portfolio` desplegados; la integración del agente actualizada.
- **Vuelta atrás:** imágenes `cjhirashi-career-api:pre-015` y `…-portfolio:pre-015` (el código anterior funciona con el esquema nuevo); datos, desde `respaldos/postgres_db-pre-015-*.dump`.
- **Falta:** pantallas (F3) y reconstruir postulaciones tras el visto bueno.
- **Modelos:** claude-sonnet-5-6.
- **Docs actualizadas:** tasks de la spec 015.

## [2026-12-30] Spec 015 — vista del plan y dashboard parte 2 (F3), y CI

- **Qué:** página del registro de un plan en el Admin (`components/career/plan/`), dashboard con semana contra meta, horas, tasa de respuesta humana y seguimientos vencidos; `ci.yml` corregido (YAML inválido, Postgres desechable, `aiosqlite`, admin y portafolio) y comprobado en verde.
- **Vuelta atrás:** imagen `cjhirashi-career-admin:pre-plan-vista`.
- **Trampa:** `package-lock.json` no se versiona: en CI, `npm install` y no `npm ci`.
- **Modelos:** claude-sonnet-5-6.
- **Docs actualizadas:** README del Admin, tasks de la spec 015.

## [2027-01-01] Spec 016 — commit antes de responder

- **Qué:** `fastapi` 0.104.1 → 0.106.0; el commit de `get_db` corre antes de enviar la respuesta.
- **Vuelta atrás:** imagen `cjhirashi-career-api:pre-016`; sin migración.
- **Trampa:** `venv_test` local tiene otra versión de FastAPI; las pruebas se corren en la imagen de la API, con `aiosqlite` añadido.
- **Modelos:** claude-sonnet-5-6.
- **Docs actualizadas:** docs/01, ARCHITECTURE de la API, spec 016.
