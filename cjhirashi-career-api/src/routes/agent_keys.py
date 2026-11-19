"""
Gestión de las API keys de agentes externos (spec 012).

Solo con la sesión del dueño: una key de agente no puede crear ni revocar keys
porque el middleware limita a las keys a `/career/*` y `POST /files`.
"""
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from middleware.auth import get_current_user
from models.user import User
from schemas.agent_key import AgentKeyCreate, AgentKeyCreated, AgentKeyOut, AgentKeyUpdate
from services.agent_key_service import AgentKeyLabelTaken, AgentKeyNotFound, AgentKeyService

router = APIRouter(prefix="/auth/agent-keys", tags=["Agent keys"])


@router.post("", response_model=AgentKeyCreated, status_code=status.HTTP_201_CREATED, summary="Crear API key")
async def create_agent_key(
    body: AgentKeyCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    try:
        key, raw = await AgentKeyService(db).create(current_user.id, body.label.strip(), body.agent_id)
    except AgentKeyLabelTaken:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Ya tienes una API key activa con ese nombre")
    return AgentKeyCreated(id=key.id, label=key.label, key=raw, agent_id=key.agent_id, created_at=key.created_at)


@router.get("", response_model=List[AgentKeyOut], summary="Listar API keys")
async def list_agent_keys(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return await AgentKeyService(db).list(current_user.id)


@router.patch("/{key_id}", response_model=AgentKeyOut, summary="Reasignar el agente de una key vigente")
async def update_agent_key(
    key_id: str,
    body: AgentKeyUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    try:
        return await AgentKeyService(db).update_agent(current_user.id, key_id, body.agent_id)
    except AgentKeyNotFound:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="API key no encontrada")


@router.delete("/{key_id}", status_code=status.HTTP_204_NO_CONTENT, response_class=Response, summary="Revocar API key")
async def revoke_agent_key(
    key_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    try:
        await AgentKeyService(db).revoke(current_user.id, key_id)
    except AgentKeyNotFound:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="API key no encontrada")
