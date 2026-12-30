#!/usr/bin/env python3
"""
Genera `/.well-known/agentes.json` del portafolio (spec 014) a partir de los
recursos que expone la API, para que el manifiesto no se desincronice del código.

Uso: python scripts/generate_agent_manifest.py   (desde cjhirashi-career-api)
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "cjhirashi-career-api" / "src"))

from routes.career_agent import CREATABLE_RESOURCES, RESOURCES  # noqa: E402

TARGET = ROOT / "cjhirashi-career-portfolio/public/.well-known/agentes.json"

# Solo lectura porque la API no tiene forma de escribirlos (los llena la medición del sitio).
ANALYTICS_RESOURCES = ("portal-sites", "portal-visitors", "portal-visits", "portal-events", "portal-daily")
METRIC_VIEWS = (
    "overview", "kpis", "trend", "breakdown", "channels", "sources", "campaigns", "geo",
    "devices", "pages", "paths", "retention", "realtime", "goals", "dictionary",
)

INSTRUCTIONS = """Operas la gestión de carrera y el portafolio público de la persona con las herramientas `career_*`. Tu clave ya te identifica. Puedes leer, crear, editar y borrar todo.

Cómo trabajar:
1. Busca con `career_listar` antes de crear, para no duplicar. Nunca inventes un id.
2. `career_actualizar` recibe en `data` solo lo que cambia; una lista u objeto se reemplaza entero. Campos inexistentes se rechazan; tipos y valores exactos en `career_campos`.
3. Textos largos (fichas de proyecto, posts): en `career_ver`, si ves `_long_fields`, lee cada uno con `field` + `offset` hasta que `next_offset` sea nulo. Para cambiar una parte usa `career_editar_texto`; no reescribas el campo entero.
4. Borrar pide aprobación; hazlo solo si lo piden.
5. Fechas AAAA-MM-DD; fecha y hora ISO 8601 con zona.

Publicar (lo público cambia al instante, hazlo solo cuando lo pidan):
- projects: visible salvo `status` archived. Para un borrador créalo con `status` archived; publicar = active o in_development. Destacar: `is_featured`.
- publications (blog): solo salen en el sitio con `platform` portfolio_web (otra plataforma es registro de redes). `status` draft (oculto), scheduled (con `published_at` futuro, sale solo) o published (con `published_at`). En inicio: `featured_on_home`.
- portal-home, portal-about, portal-contact: un solo registro; edítalo, no crees otro.
- En inicio: competencies `featured_on_home`, achievements `home`; en el portafolio: achievements `visible_on_portal`.
- Imágenes: sube con `career_subir_archivo` y pon el `download_url` en `image_url`, `photo_url` o `hero_photo_url`.

Plan de búsqueda (el avance se calcula; nunca lo escribas ni pongas cifras a mano):
- Las cifras de la semana o del plan salen de `career_plan_semana` y `career_plan_resumen` (plan_id o "active"); cada meta trae meta, real e ids. El resumen trae además todas las semanas (figures: meta y real; real nulo si no ha empezado), figures_total, channels y channel_hours.
- Los canales del plan y sus horas son registros plan-channels, no texto. Si channel_hours pasa de weekly_capacity_hours, avisa; no cambies las horas por tu cuenta.
- Registra toda vacante revisada, también la descartada (evaluation do_not_apply + discard_reason).
- Postular = crear en applications (channel: cold, relational, recruiter, inbound); la etapa se cambia ahí (`stage`) y la vacante la refleja. Con compatibilidad baja o sin contacto se guarda con `warnings`: díselo a la persona.
- Mensajes a contactos (contact-interactions): se crean `state` draft; approved cuando la persona apruebe; sent solo cuando de verdad se envió. La respuesta recibida es otro registro con direction in. Comentarios en redes: kind comment (no cuentan).
- Respuestas a una postulación (application-interactions): kind submission, auto_ack (acuse automático, no cuenta como respuesta), human_reply o rejection.
- plan-goals: plan_id*, metric* (vacancies_reviewed, applications, contacts_identified, messages_sent, new_conversations, recruiters_approached, companies_researched, interviews, hours), target*, scope (week, period), from_week (lunes); para cambiar una meta crea otra con from_week.
- plan-channels: plan_id*, name*, weekly_hours*, position. plan-blocks: plan_id*, weekday* (0 lunes), start_time*, end_time*, activity*. plan-block-logs («Hecho»): block_id*, date, minutes. plan-companies: plan_id*, target_company_id*. plan-weeks: plan_id*, week_start*, review, adjustments. follow-ups: due_on*, action*, application_id o contact_id, done_at.

Campos principales (* obligatorio al crear):
- vacancies: company*, exact_role*, vacancy_url, source, posted_date, location, work_modality, seniority_level, salary_min, salary_max, required_skills[], fit_percentage, evaluation (apply, do_not_apply, pending_review), process_stage (not_applied, applied, screening, hr_interview, technical_interview, technical_test, final_interview, offer, hiring_process, hired, rejected, withdrawn, no_response), priority, offer_summary, analysis_notes, found_date, discard_reason, target_company_id, search_platform_id, cv_version_id, contact_id.
- applications: vacancy_id*, applied_at, stage, channel, market_segment_id, current_status, final_result, cv_version_id, cover_letter_version_id, recruiter_contact_id. application-interactions: application_id*, interaction_at, channel, content_sent, response_received, status, direction, kind.
- interviews: application_id*, interview_type, scheduled_at, interviewers, questions_asked, answers_given, feedback_received, overall_impression, interview_result, state (scheduled, done, cancelled, rescheduled).
- cv-versions y cover-letter-versions (solo registro, sin el texto): title*, target_role_id, status.
- target-companies: company_name*, tier, priority, status, industry_sector, tech_stack[], company_website, notes. target-roles: role_name*, priority_order, salary_min, salary_max, key_requirements, is_active.
- networking-contacts: name*, role_title, company_or_specialty, linkedin_url, email, role_category, contact_status, target_company_id, identified_on, notes. contact-interactions: contact_id*, state, direction, kind, sent_at, application_id, interaction_at, channel, content_sent. networking-activities: activity_type*, category, concrete_action, times_completed.
- search-plans: name, period_start, period_end, plan_status, min_fit, weekly_capacity_hours, strategy, replaces_plan_id (un solo plan in_progress; completion_percentage se calcula). search-platforms: name*, profile_url, username, profile_headline, is_active. market-segments: market_type, channel_name, strategy_text, priority.
- work-history: company*, role_title*, start_date, end_date, description, narrative, achievement_ids[], learnings.
- achievements: title*, work_history_id, challenge, solution, context{}, impact_metrics{}, executive_storytelling, demonstrated_competency_ids[].
- competencies: name*, type* (technical, transferable, business), category, level, years_of_experience. certifications: name*, institution, year, status, description, document_url.
- projects: title*, slug, category, year, card_summary, presentacion, tecnico, estado (markdown), estado_verificado_el, metric1_label y metric1_value (hasta 4), competency_ids[], releases[{version,nombre,alcance}], github_url, demo_url, image_url.
- publications: title*, slug, excerpt, body_content, content_type, tags, platform, publication_url, reading_minutes, related_project_id.
- portal-home: hero_title, hero_subtitle, hero_intro, cta1_label, cta1_url, stat1_label, stat1_value (cta hasta 2, stat hasta 4). portal-about: name, professional_tagline, bio_summary, unique_value_proposition, timeline_milestones[{start_date,end_date,company,title,description}]. portal-contact: contact_email, whatsapp, location, availability_status, footer_links[{label,url}], linkedin_url, github_url, github_username.
- portal-goals: name*, type* (event, page, outbound, min_active, min_pages), match* ({event_type} | {path_prefix} | {url_contains} | {ms} | {pages}), site_id* (de portal-sites). portal-funnels: name*, site_id*, steps*[{label,type,match}] (2 o más). portal-annotations: day*, title*, kind* (blog_post, application, deploy, other), site_id*.
- contact-messages (no se crean): `status` new, read, archived."""


def _text(description: str = "") -> dict:
    return {"type": "string", "description": description} if description else {"type": "string"}


def _integer(description: str = "") -> dict:
    return {"type": "integer", "description": description} if description else {"type": "integer"}


def _choice(values) -> dict:
    return {"type": "string", "enum": list(values)}


def _tool(name, description, method, path, properties=None, required=(), query=()) -> dict:
    return {
        "nombre": f"career_{name}",
        "descripcion": description,
        "metodo": method,
        "ruta": f"/api/career/{path}",
        "parametros": {"type": "object", "properties": properties or {}, "required": list(required)},
        "consulta": list(query),
        "cabeceras": {},
        "aprobacion": method == "DELETE",
    }


def build() -> dict:
    resource = _choice(RESOURCES)
    record = {"resource": resource, "id": _text()}
    listing = {
        "search": _text("Texto libre en los campos de texto."),
        "filters": _text('Texto JSON {campo: valor o [valores]}, p. ej. {"status":["draft"]}.'),
        "sort_by": _text("Campo para ordenar."),
        "sort_dir": _choice(("asc", "desc")),
        "skip": _integer(),
        "limit": _integer("20 por omisión."),
    }
    window = {
        "site_id": _text(),
        "since": _text("AAAA-MM-DD"),
        "until": _text("AAAA-MM-DD"),
        "days": _integer("Días de la ventana (30 por omisión)."),
        "filters": _text('Texto JSON, p. ej. {"channel":"Organic Social"}. Claves: vista dictionary.'),
        "exclude_bots": {"type": "boolean"},
        "exclude_owner": {"type": "boolean"},
    }
    metrics = {
        "view": _choice(METRIC_VIEWS),
        **window,
        "compare": _choice(("none", "previous", "year", "weekday")),
        "granularity": _choice(("day", "week", "month")),
        "dimension": _text("Para breakdown: channel, source, country, device_type, browser, os, utm_campaign, entry_page…"),
        "level": _text("Para geo."),
        "by": _text("Para devices."),
        "weeks": _integer("Para retention."),
        "minutes": _integer("Para realtime."),
        "limit": _integer(),
    }
    analytics = {
        **{k: v for k, v in listing.items() if k not in ("search", "limit")},
        "limit": _integer("Usa 20 o menos: las filas son grandes."),
        "since": _text("AAAA-MM-DD"),
        "until": _text("AAAA-MM-DD"),
        "site_id": _text(),
    }
    analytics_resource = _choice(ANALYTICS_RESOURCES)

    tools = [
        _tool("listar", "Lista registros: total e items (textos cortados). Si next_skip no es nulo, pide el resto con skip.",
              "GET", "agent/records",
              {"resource": resource, **listing, "fields": _text("Campos a devolver, separados por coma.")},
              ["resource"], ["resource", "search", "filters", "fields", "sort_by", "sort_dir", "skip", "limit"]),
        _tool("ver", "Lee un registro por id. Un texto muy largo se lee por tramos con field + offset.",
              "GET", "agent/record",
              {**record, "fields": _text("Campos a devolver, separados por coma."),
               "field": _text("Campo de texto a leer por tramos."), "offset": _integer("Carácter inicial del tramo.")},
              ["resource", "id"], ["resource", "id", "fields", "field", "offset"]),
        _tool("campos", "Campos, tipos, valores permitidos y cuáles se editan en un recurso.",
              "GET", "agent/fields", {"resource": resource}, ["resource"], ["resource"]),
        _tool("valores", "Valores distintos que ya existen en un campo de texto (categorías, plataformas…).",
              "GET", "{resource}/distinct/{field}", {"resource": resource, "field": _text()}, ["resource", "field"]),
        _tool("crear", "Crea un registro. En portafolio, proyectos y blog puede quedar publicado al instante.",
              "POST", "agent/write",
              {"resource": _choice(CREATABLE_RESOURCES), "data": {"type": "object", "description": "Campos del registro nuevo."}},
              ["resource", "data"], ["resource"]),
        _tool("actualizar", "Edita, publica, despublica u ordena un registro. Envía solo los campos que cambian.",
              "PUT", "agent/write",
              {**record, "data": {"type": "object", "description": "Solo los campos que cambian."}},
              ["resource", "id", "data"], ["resource", "id"]),
        _tool("editar_texto", "Cambia una parte de un texto largo sin reenviarlo: find + replace, o append.",
              "PATCH", "agent/text",
              {**record, "field": _text("Campo de texto."), "find": _text("Fragmento exacto, debe salir una sola vez."),
               "replace": _text("Texto nuevo."), "append": _text("Texto a añadir al final.")},
              ["resource", "id", "field"], ["resource", "id"]),
        _tool("borrar", "Borra un registro. No se puede deshacer.",
              "DELETE", "agent/write", record, ["resource", "id"], ["resource", "id"]),
        _tool("subir_archivo", "Sube un archivo (texto o base64) y devuelve su download_url. Público por omisión.",
              "POST", "agent/files",
              {"filename": _text("Con extensión."), "content": _text("Para texto, SVG, HTML o markdown."),
               "content_base64": _text("Para binarios."), "content_type": _text(),
               "category": _text("Carpeta."), "description": _text(), "is_public": {"type": "boolean"}},
              ["filename"]),
        _tool("analitica_listar", "Lista sitios, visitantes, visitas, eventos o totales diarios del portafolio.",
              "GET", "{resource}", {"resource": analytics_resource, **analytics}, ["resource"],
              ["skip", "limit", "sort_by", "sort_dir", "since", "until", "site_id", "filters"]),
        _tool("analitica_contar", "Cuenta sitios, visitantes, visitas, eventos o días medidos.",
              "GET", "{resource}/count",
              {"resource": analytics_resource, "since": _text("AAAA-MM-DD"), "until": _text("AAAA-MM-DD"),
               "site_id": _text(), "filters": _text("Texto JSON {campo: valor o [valores]}.")},
              ["resource"], ["since", "until", "site_id", "filters"]),
        _tool("analitica_ver", "Lee un sitio, visitante, visita, evento o día medido por id.",
              "GET", "{resource}/{id}", {"resource": analytics_resource, "id": _text()}, ["resource", "id"]),
        _tool("metricas", "Métricas del portafolio público según la vista pedida.",
              "GET", "portal-metrics/{view}", metrics, ["view"], [k for k in metrics if k != "view"]),
        _tool("embudo", "Resultado de un embudo (id de portal-funnels) en un periodo.",
              "GET", "portal-metrics/funnel/{funnel_id}", {"funnel_id": _text(), **window}, ["funnel_id"], list(window)),
        _tool("recalcular_metricas", "Recalcula las métricas derivadas de un periodo desde los eventos.",
              "POST", "portal-metrics/rebuild",
              {**{k: window[k] for k in ("site_id", "since", "until", "days")}, "include_visits": {"type": "boolean"}},
              [], ["site_id", "since", "until", "days", "include_visits"]),
        _tool("resumen", "Resumen de la búsqueda de empleo: panorama (search-overview) o por semana (weekly).",
              "GET", "metrics/{view}",
              {"view": _choice(("search-overview", "weekly")), "limit": _integer("Semanas en weekly.")},
              ["view"], ["limit"]),
        _tool("plan_semana", "Avance de una semana del plan de búsqueda: meta, real e ids, agenda, horas, seguimientos, borradores y avisos.",
              "GET", "search-plans/{plan_id}/week",
              {"plan_id": _text('Id del plan o "active".'), "start": _text("AAAA-MM-DD de cualquier día de la semana; hoy si se omite.")},
              ["plan_id"], ["start"]),
        _tool("plan_resumen", "Plan de búsqueda completo: todas las semanas con meta y real, total, canales con horas y conversión por canal.",
              "GET", "search-plans/{plan_id}/summary", {"plan_id": _text('Id del plan o "active".')}, ["plan_id"]),
        _tool("plan_cerrar_semana", "Cierra una semana con su revisión y guarda la foto de las cifras. No se reabre.",
              "POST", "search-plans/{plan_id}/weeks/{start}/close",
              {"plan_id": _text('Id del plan o "active".'), "start": _text("Lunes AAAA-MM-DD."),
               "review": _text("Qué pasó."), "adjustments": _text("Qué se cambia.")},
              ["plan_id", "start"]),
        _tool("repos_github", "Repositorios públicos del GitHub configurado en portal-contact.", "GET", "github/repos"),
    ]
    return {
        "version": 1,
        "clave": "career",
        "nombre": "Career",
        "descripcion": "Gestión de carrera: búsqueda de empleo, perfil, portafolio público, blog y su analítica.",
        "identidad": "/api/career/agent/identity",
        "instrucciones": INSTRUCTIONS,
        "herramientas": tools,
    }


def render() -> str:
    return json.dumps(build(), ensure_ascii=False, indent=1) + "\n"


if __name__ == "__main__":
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    TARGET.write_text(render())
    print(f"{TARGET} · {len(build()['herramientas'])} herramientas · instrucciones {len(INSTRUCTIONS)} caracteres")
