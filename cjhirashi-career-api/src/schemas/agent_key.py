from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field

AGENT_ID_PATTERN = r"^[a-z0-9][a-z0-9-]{0,31}$"


class AgentKeyCreate(BaseModel):
    label: str = Field(min_length=1, max_length=64)
    agent_id: Optional[str] = Field(default=None, pattern=AGENT_ID_PATTERN)


class AgentKeyUpdate(BaseModel):
    agent_id: Optional[str] = Field(default=None, pattern=AGENT_ID_PATTERN)


class AgentKeyOut(BaseModel):
    id: str
    label: str
    agent_id: Optional[str] = None
    created_at: datetime
    last_used_at: Optional[datetime] = None
    revoked_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class AgentKeyCreated(BaseModel):
    id: str
    label: str
    key: str
    agent_id: Optional[str] = None
    created_at: datetime


class AgentWriteOut(BaseModel):
    id: int
    occurred_at: datetime
    agent_id: Optional[str] = None
    key_id: str
    operation: str
    resource: str
    record_id: Optional[str] = None
    method: str
    request_path: str

    class Config:
        from_attributes = True
