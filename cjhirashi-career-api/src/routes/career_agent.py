"""
Superficie compacta para agentes conectados por manifiesto (spec 014).

El manifiesto público (`/.well-known/agentes.json`) apunta aquí y a las rutas de
lectura de `/career/*`. La frontera de permisos es la de siempre: una API key de
agente entra a `/career/*` y puede subir archivos, nada más. Este router no
restringe recursos; solo adapta el formato (recurso como parámetro, campos dentro
de `data`, respuestas que caben en el contexto de un modelo).
"""
import base64
import binascii
import json
import mimetypes
from typing import Any, Dict, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from pydantic import BaseModel, ValidationError
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from middleware.auth import get_current_user
from models.user import User
from routes.files import store_upload
# Estos imports registran cada recurso en RESOURCE_SPECS.
from routes import (  # noqa: F401
    admin_contact_messages, career_digital, career_identity, career_plan, career_search, portal_analytics,
)
from routes.career_common import (
    RESOURCE_SPECS,
    ResourceSpec,
    create_record,
    delete_record,
    parse_filters,
    update_record,
)
from schemas.file_upload import FileUploadResponse

RESOURCES = (
    "vacancies",
    "applications",
    "application-interactions",
    "interviews",
    "cv-versions",
    "cover-letter-versions",
    "target-companies",
    "target-roles",
    "networking-contacts",
    "contact-interactions",
    "networking-activities",
    "search-plans",
    "search-platforms",
    "market-segments",
    "plan-goals",
    "plan-channels",
    "plan-blocks",
    "plan-block-logs",
    "plan-companies",
    "plan-weeks",
    "follow-ups",
    "work-history",
    "achievements",
    "competencies",
    "certifications",
    "projects",
    "publications",
    "portal-home",
    "portal-about",
    "portal-contact",
    "portal-goals",
    "portal-funnels",
    "portal-annotations",
    "contact-messages",
)
# Los mensajes solo entran por el formulario público: la API no tiene forma de crearlos.
CREATABLE_RESOURCES = tuple(r for r in RESOURCES if r != "contact-messages")

Resource = Literal[RESOURCES]
CreatableResource = Literal[CREATABLE_RESOURCES]

CUT_MARK = "…[cortado]"
LIST_TEXT_LIMIT = 300
RECORD_BUDGET = 45_000  # el cliente corta a 60 000 caracteres
RECORD_TEXT_LIMIT = 2_000
CHUNK = 40_000

router = APIRouter(prefix="/career/agent", tags=["Career - Agents"])


class RecordData(BaseModel):
    data: Dict[str, Any]


class TextEdit(BaseModel):
    field: str
    find: Optional[str] = None
    replace: Optional[str] = None
    append: Optional[str] = None


class FileData(BaseModel):
    filename: str
    content: Optional[str] = None
    content_base64: Optional[str] = None
    content_type: Optional[str] = None
    category: Optional[str] = None
    description: Optional[str] = None
    is_public: bool = True


def _unprocessable(detail: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=detail)


def _shorten(value: Any, limit: int) -> Any:
    if isinstance(value, str) and len(value) > limit:
        return value[:limit] + CUT_MARK
    if isinstance(value, list):
        return [_shorten(item, limit) for item in value]
    if isinstance(value, dict):
        return {key: _shorten(item, limit) for key, item in value.items()}
    return value


def _has_cut_mark(value: Any) -> bool:
    if isinstance(value, str):
        return CUT_MARK in value
    if isinstance(value, list):
        return any(_has_cut_mark(item) for item in value)
    if isinstance(value, dict):
        return any(_has_cut_mark(item) for item in value.values())
    return False


def _dump(spec: ResourceSpec, obj: Any) -> dict:
    return spec.response_schema.model_validate(obj, from_attributes=True).model_dump(
        mode="json", exclude={"user_id"}
    )


def _selected(record: dict, fields: Optional[str]) -> dict:
    if not fields:
        return record
    wanted = [name.strip() for name in fields.split(",") if name.strip()]
    unknown = sorted(set(wanted) - set(record))
    if unknown:
        raise _unprocessable(f"Campos desconocidos: {', '.join(unknown)}. Hay: {', '.join(record)}")
    return {name: record[name] for name in record if name == "id" or name in wanted}


def _validated(schema: type[BaseModel], data: Dict[str, Any]) -> BaseModel:
    """El esquema del recurso ignora campos desconocidos; aquí se rechazan para no fingir que se guardaron."""
    unknown = sorted(set(data) - set(schema.model_fields))
    if unknown:
        raise _unprocessable(
            f"Campos desconocidos: {', '.join(unknown)}. Permitidos: {', '.join(schema.model_fields)}"
        )
    if _has_cut_mark(data):
        raise _unprocessable(
            f"El texto trae la marca «{CUT_MARK}»: es un recorte. Léelo completo o usa la edición parcial."
        )
    try:
        return schema.model_validate(data)
    except ValidationError as exc:
        problems = "; ".join(
            f"{'.'.join(str(part) for part in e['loc']) or 'data'}: {e['msg']}" for e in exc.errors()
        )
        raise _unprocessable(problems) from exc


async def _record(spec: ResourceSpec, db: AsyncSession, user_id: str, item_id: str) -> Any:
    obj = await spec.repository.get_for_user(db, user_id, item_id)
    if obj is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"{spec.entity_name} not found")
    return obj


def _field_type(prop: dict, definitions: dict) -> str:
    if "$ref" in prop:
        return _field_type(definitions[prop["$ref"].rsplit("/", 1)[-1]], definitions)
    if "anyOf" in prop:
        return " | ".join(_field_type(p, definitions) for p in prop["anyOf"] if p.get("type") != "null")
    if "enum" in prop:
        return "uno de: " + ", ".join(str(v) for v in prop["enum"])
    if prop.get("type") == "array":
        return f"lista de {_field_type(prop.get('items', {}), definitions)}"
    if "properties" in prop:
        return "objeto {" + ", ".join(prop["properties"]) + "}"
    return prop.get("format") or prop.get("type") or "cualquiera"


@router.get("/identity", summary="Comprueba la credencial del agente")
async def identity(request: Request, current_user: User = Depends(get_current_user)):
    return {"agente": getattr(request.state, "agent_label", "")}


@router.get("/fields", summary="Campos de un recurso")
async def fields(resource: Resource = Query(...), current_user: User = Depends(get_current_user)):
    spec = RESOURCE_SPECS[resource]
    creatable = spec.create_schema is not None
    schema = (spec.create_schema or spec.response_schema).model_json_schema()
    required = set(schema.get("required", [])) if creatable else set()
    definitions = schema.get("$defs", {})
    return {
        "resource": resource,
        "creatable": creatable,
        "editable_fields": list(spec.update_schema.model_fields),
        "fields": {
            name: _field_type(prop, definitions) + (" (obligatorio al crear)" if name in required else "")
            for name, prop in schema["properties"].items()
        },
    }


@router.get("/records", summary="Lista registros de un recurso (textos largos cortados)")
async def list_records(
    resource: Resource = Query(...),
    search: Optional[str] = Query(None),
    filters: Optional[str] = Query(None, description="Objeto JSON {campo: valor | [valores]}"),
    fields: Optional[str] = Query(None, description="Campos a devolver, separados por coma"),
    sort_by: Optional[str] = Query(None),
    sort_dir: str = Query("desc", pattern="^(asc|desc)$"),
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    spec = RESOURCE_SPECS[resource]
    parsed = parse_filters(filters)
    total = await spec.repository.count_for_user(db, current_user.id, search=search, filters=parsed)
    rows = await spec.repository.list_for_user(
        db,
        current_user.id,
        skip=skip,
        limit=limit,
        sort_by=sort_by,
        sort_dir=sort_dir,
        search=search,
        filters=parsed,
    )
    items, size = [], 0
    for row in rows:
        item = _shorten(_selected(_dump(spec, row), fields), LIST_TEXT_LIMIT)
        size += len(json.dumps(item, ensure_ascii=False))
        if items and size > RECORD_BUDGET:
            break
        items.append(item)
    returned = skip + len(items)
    return {"total": total, "next_skip": returned if returned < total else None, "items": items}


@router.get("/record", summary="Lee un registro; los textos muy largos se leen por tramos")
async def get_record(
    resource: Resource = Query(...),
    id: str = Query(...),
    fields: Optional[str] = Query(None, description="Campos a devolver, separados por coma"),
    field: Optional[str] = Query(None, description="Un campo de texto, para leerlo por tramos"),
    offset: int = Query(0, ge=0),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    spec = RESOURCE_SPECS[resource]
    record = _dump(spec, await _record(spec, db, current_user.id, id))
    if field:
        if field not in record or not isinstance(record[field], (str, type(None))):
            raise _unprocessable(f"{field} no es un campo de texto de {resource}")
        text = record[field] or ""
        end = offset + CHUNK
        return {
            "id": id,
            "field": field,
            "total_chars": len(text),
            "offset": offset,
            "next_offset": end if end < len(text) else None,
            "text": text[offset:end],
        }
    record = _selected(record, fields)
    if len(json.dumps(record, ensure_ascii=False)) <= RECORD_BUDGET:
        return record
    long_fields = {
        name: len(value)
        for name, value in record.items()
        if isinstance(value, str) and len(value) > RECORD_TEXT_LIMIT
    }
    return {**_shorten(record, RECORD_TEXT_LIMIT), "_long_fields": long_fields}


@router.post("/write", status_code=status.HTTP_201_CREATED, summary="Crea un registro")
async def create(
    body: RecordData,
    resource: CreatableResource = Query(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    spec = RESOURCE_SPECS[resource]
    payload = _validated(spec.create_schema, body.data)
    created = await create_record(spec, db, current_user.id, payload.model_dump())
    return _shorten(_dump(spec, created), LIST_TEXT_LIMIT)


@router.put("/write", summary="Edita un registro")
async def update(
    body: RecordData,
    resource: Resource = Query(...),
    id: str = Query(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not body.data:
        raise _unprocessable("data está vacío")
    spec = RESOURCE_SPECS[resource]
    changes = _validated(spec.update_schema, body.data).model_dump(exclude_unset=True)
    updated = await update_record(spec, db, current_user.id, id, changes)
    return _shorten(_dump(spec, updated), LIST_TEXT_LIMIT)


@router.patch("/text", summary="Edita un fragmento de un campo de texto")
async def edit_text(
    body: TextEdit,
    resource: Resource = Query(...),
    id: str = Query(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    replacing = body.find is not None and body.replace is not None
    appending = body.append is not None
    if replacing == appending or (body.find is None) != (body.replace is None):
        raise _unprocessable("Envía find y replace, o solo append")
    spec = RESOURCE_SPECS[resource]
    record = _dump(spec, await _record(spec, db, current_user.id, id))
    if body.field not in spec.update_schema.model_fields or not isinstance(
        record.get(body.field), (str, type(None))
    ):
        raise _unprocessable(f"{body.field} no es un campo de texto editable de {resource}")
    text = record.get(body.field) or ""
    if replacing:
        found = text.count(body.find) if body.find else 0
        if found != 1:
            raise _unprocessable(f"find debe aparecer exactamente una vez; aparece {found}")
        text = text.replace(body.find, body.replace)
    else:
        text += body.append
    changes = _validated(spec.update_schema, {body.field: text}).model_dump(exclude_unset=True)
    await update_record(spec, db, current_user.id, id, changes)
    return {"id": id, "field": body.field, "total_chars": len(text)}


@router.delete(
    "/write",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
    summary="Borra un registro",
)
async def delete(
    resource: Resource = Query(...),
    id: str = Query(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await delete_record(RESOURCE_SPECS[resource], db, current_user.id, id)


@router.post(
    "/files",
    status_code=status.HTTP_201_CREATED,
    response_model=FileUploadResponse,
    summary="Sube un archivo enviado como JSON (texto o base64)",
)
async def upload_file(
    body: FileData,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if (body.content is None) == (body.content_base64 is None):
        raise _unprocessable("Envía content (texto) o content_base64, uno de los dos")
    if body.content is not None:
        contents = body.content.encode("utf-8")
    else:
        try:
            contents = base64.b64decode(body.content_base64, validate=True)
        except (binascii.Error, ValueError) as exc:
            raise _unprocessable("content_base64 no es base64 válido") from exc
    return await store_upload(
        db,
        current_user,
        contents,
        filename=body.filename,
        content_type=body.content_type or mimetypes.guess_type(body.filename)[0],
        description=body.description,
        category=body.category,
        is_public=body.is_public,
    )
