"""
Pydantic schemas - Career domain (v2), Dominio 1: Identidad Profesional.

Covers: identity, competencies, certifications, target_roles, work_history,
achievements, projects.
"""
from pydantic import BaseModel, Field, field_validator
from typing import Optional, List, Dict, Any, Literal, Union
from datetime import date, datetime


# ============================================================================
# Identity
# ============================================================================

class IdentityBase(BaseModel):
    professional_tagline: Optional[str] = Field(None, max_length=255)
    bio_summary: Optional[str] = None
    unique_value_proposition: Optional[str] = None
    modality_priority: Optional[List[str]] = None
    availability_hours: Optional[str] = Field(None, max_length=100)
    notes: Optional[str] = None


class IdentityCreate(IdentityBase):
    pass
    notes: Optional[str] = None


class IdentityUpdate(IdentityBase):
    pass
    notes: Optional[str] = None


class IdentityResponse(IdentityBase):
    id: str
    user_id: str
    created_at: datetime
    updated_at: datetime
    notes: Optional[str] = None

    class Config:
        from_attributes = True


# ============================================================================
# Competency
# ============================================================================

CompetencyTypeLiteral = Literal["technical", "transferable", "business"]


class CompetencyBase(BaseModel):
    name: str = Field(..., max_length=255)
    type: CompetencyTypeLiteral
    category: Optional[str] = Field(None, max_length=100)
    level: Optional[str] = Field(None, max_length=50)
    years_of_experience: Optional[float] = None
    practice_start_date: Optional[date] = None
    context_libraries: Optional[List[Any]] = None
    depth_description: Optional[str] = None
    market_gaps: Optional[str] = None
    honesty_note: Optional[str] = None
    proficiency_score: Optional[int] = Field(None, ge=0, le=100)
    featured_on_home: bool = False
    notes: Optional[str] = None


class CompetencyCreate(CompetencyBase):
    pass
    notes: Optional[str] = None


class CompetencyUpdate(BaseModel):
    name: Optional[str] = Field(None, max_length=255)
    type: Optional[CompetencyTypeLiteral] = None
    category: Optional[str] = None
    level: Optional[str] = None
    years_of_experience: Optional[float] = None
    practice_start_date: Optional[date] = None
    context_libraries: Optional[List[Any]] = None
    depth_description: Optional[str] = None
    market_gaps: Optional[str] = None
    honesty_note: Optional[str] = None
    proficiency_score: Optional[int] = Field(None, ge=0, le=100)
    featured_on_home: Optional[bool] = None
    notes: Optional[str] = None


class CompetencyResponse(CompetencyBase):
    id: str
    user_id: str
    created_at: datetime
    updated_at: datetime
    notes: Optional[str] = None

    class Config:
        from_attributes = True


# ============================================================================
# Certification
# ============================================================================

CertificationStatusLiteral = Literal["pending", "in_progress", "completed"]


class CertificationBase(BaseModel):
    name: str = Field(..., max_length=255)
    institution: Optional[str] = Field(None, max_length=255)
    year: Optional[int] = None
    completion_date: Optional[date] = None
    description: Optional[str] = None
    syllabus: Optional[str] = None
    document_url: Optional[str] = Field(None, max_length=1000)
    status: CertificationStatusLiteral = "pending"
    related_competency_id: Optional[str] = None
    notes: Optional[str] = None


class CertificationCreate(CertificationBase):
    pass
    notes: Optional[str] = None


class CertificationUpdate(BaseModel):
    name: Optional[str] = Field(None, max_length=255)
    institution: Optional[str] = None
    year: Optional[int] = None
    completion_date: Optional[date] = None
    description: Optional[str] = None
    syllabus: Optional[str] = None
    document_url: Optional[str] = Field(None, max_length=1000)
    status: Optional[CertificationStatusLiteral] = None
    related_competency_id: Optional[str] = None
    notes: Optional[str] = None


class CertificationResponse(CertificationBase):
    id: str
    user_id: str
    created_at: datetime
    updated_at: datetime
    notes: Optional[str] = None

    class Config:
        from_attributes = True


# ============================================================================
# TargetRole
# ============================================================================

class TargetRoleBase(BaseModel):
    role_name: str = Field(..., max_length=255)
    priority_order: Optional[int] = Field(None, ge=1, le=3)
    salary_median: Optional[int] = None
    salary_min: Optional[int] = None
    salary_max: Optional[int] = None
    years_experience_required: Optional[int] = None
    description: Optional[str] = None
    market_active_vacancies: Optional[int] = None
    market_validated_at: Optional[date] = None
    market_sources: Optional[List[Any]] = None
    current_accessibility: Optional[str] = Field(None, max_length=100)
    key_requirements: Optional[str] = None
    is_active: bool = True
    notes: Optional[str] = None


class TargetRoleCreate(TargetRoleBase):
    pass
    notes: Optional[str] = None


class TargetRoleUpdate(BaseModel):
    role_name: Optional[str] = Field(None, max_length=255)
    priority_order: Optional[int] = Field(None, ge=1, le=3)
    salary_median: Optional[int] = None
    salary_min: Optional[int] = None
    salary_max: Optional[int] = None
    years_experience_required: Optional[int] = None
    description: Optional[str] = None
    market_active_vacancies: Optional[int] = None
    market_validated_at: Optional[date] = None
    market_sources: Optional[List[Any]] = None
    current_accessibility: Optional[str] = None
    key_requirements: Optional[str] = None
    is_active: Optional[bool] = None
    notes: Optional[str] = None


class TargetRoleResponse(TargetRoleBase):
    id: str
    user_id: str
    created_at: datetime
    updated_at: datetime
    notes: Optional[str] = None

    class Config:
        from_attributes = True


# ============================================================================
# WorkHistory
# ============================================================================

class WorkHistoryBase(BaseModel):
    company: str = Field(..., max_length=255)
    role_title: str = Field(..., max_length=255)
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    people_managed: Optional[str] = Field(None, max_length=100)
    description: Optional[str] = None
    narrative: Optional[str] = None
    achievement_ids: List[str] = Field(default_factory=list)
    # JSONB: object, array, or legacy scalar string from the admin editor.
    key_metrics: Optional[Any] = None
    learnings: Optional[str] = None
    contract_type: Optional[str] = Field(None, max_length=50)
    industry_sector: Optional[str] = Field(None, max_length=100)
    notes: Optional[str] = None


class WorkHistoryCreate(WorkHistoryBase):
    pass
    notes: Optional[str] = None


class WorkHistoryUpdate(BaseModel):
    company: Optional[str] = Field(None, max_length=255)
    role_title: Optional[str] = Field(None, max_length=255)
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    people_managed: Optional[str] = None
    description: Optional[str] = None
    narrative: Optional[str] = None
    achievement_ids: Optional[List[str]] = None
    key_metrics: Optional[Any] = None
    learnings: Optional[str] = None
    contract_type: Optional[str] = None
    industry_sector: Optional[str] = None
    notes: Optional[str] = None


class WorkHistoryResponse(WorkHistoryBase):
    id: str
    user_id: str
    created_at: datetime
    updated_at: datetime
    notes: Optional[str] = None

    class Config:
        from_attributes = True


# ============================================================================
# Achievement
# ============================================================================

EvidenceTypeLiteral = Literal["direct_account", "public_backed"]


class AchievementBase(BaseModel):
    title: str = Field(..., max_length=255)
    work_history_id: Optional[str] = None
    context: Optional[Dict[str, Any]] = None
    challenge: Optional[str] = None
    solution: Optional[str] = None
    impact_metrics: Optional[Dict[str, Any]] = None
    evidence_type: Optional[EvidenceTypeLiteral] = None
    documentation_urls: Optional[str] = None
    executive_storytelling: Optional[str] = None
    demonstrated_competency_ids: Optional[List[str]] = None
    visible_on_cv: bool = True
    visible_in_interview: bool = True
    visible_on_portal: bool = False
    home: bool = False
    notes: Optional[str] = None


class AchievementCreate(AchievementBase):
    pass
    notes: Optional[str] = None


class AchievementUpdate(BaseModel):
    title: Optional[str] = Field(None, max_length=255)
    work_history_id: Optional[str] = None
    context: Optional[Dict[str, Any]] = None
    challenge: Optional[str] = None
    solution: Optional[str] = None
    impact_metrics: Optional[Dict[str, Any]] = None
    evidence_type: Optional[EvidenceTypeLiteral] = None
    documentation_urls: Optional[str] = None
    executive_storytelling: Optional[str] = None
    demonstrated_competency_ids: Optional[List[str]] = None
    visible_on_cv: Optional[bool] = None
    visible_in_interview: Optional[bool] = None
    visible_on_portal: Optional[bool] = None
    home: Optional[bool] = None
    notes: Optional[str] = None


class AchievementResponse(AchievementBase):
    id: str
    user_id: str
    created_at: datetime
    updated_at: datetime
    notes: Optional[str] = None

    class Config:
        from_attributes = True


# ============================================================================
# Project
# ============================================================================

ProjectStatusLiteral = Literal["active", "in_development", "archived"]


class ProjectBase(BaseModel):
    title: str = Field(..., max_length=255)
    slug: Optional[str] = Field(None, max_length=255)
    category: Optional[str] = Field(None, max_length=50)
    industry: Optional[str] = Field(None, max_length=100)
    year: Optional[int] = None
    card_summary: Optional[str] = Field(None, max_length=500)
    competency_ids: Optional[List[str]] = None
    metric1_label: Optional[str] = Field(None, max_length=100)
    metric1_value: Optional[str] = Field(None, max_length=500)
    metric2_label: Optional[str] = Field(None, max_length=100)
    metric2_value: Optional[str] = Field(None, max_length=500)
    metric3_label: Optional[str] = Field(None, max_length=100)
    metric3_value: Optional[str] = Field(None, max_length=500)
    metric4_label: Optional[str] = Field(None, max_length=100)
    metric4_value: Optional[str] = Field(None, max_length=500)
    presentacion: Optional[str] = None
    tecnico: Optional[str] = None
    estado: Optional[str] = None
    estado_verificado_el: Optional[date] = None
    github_url: Optional[str] = Field(None, max_length=500)
    demo_url: Optional[str] = Field(None, max_length=500)
    notebook_url: Optional[str] = Field(None, max_length=500)
    evidence_sources: Optional[str] = None
    releases: Optional[List[Any]] = None
    status: ProjectStatusLiteral = "active"
    is_featured: bool = False
    image_url: Optional[str] = Field(None, max_length=1024)
    notes: Optional[str] = None


class ProjectCreate(ProjectBase):
    pass
    notes: Optional[str] = None


class ProjectUpdate(BaseModel):
    title: Optional[str] = Field(None, max_length=255)
    slug: Optional[str] = None
    category: Optional[str] = None
    industry: Optional[str] = None
    year: Optional[int] = None
    card_summary: Optional[str] = None
    competency_ids: Optional[List[str]] = None
    metric1_label: Optional[str] = None
    metric1_value: Optional[str] = None
    metric2_label: Optional[str] = None
    metric2_value: Optional[str] = None
    metric3_label: Optional[str] = None
    metric3_value: Optional[str] = None
    metric4_label: Optional[str] = None
    metric4_value: Optional[str] = None
    presentacion: Optional[str] = None
    tecnico: Optional[str] = None
    estado: Optional[str] = None
    estado_verificado_el: Optional[date] = None
    github_url: Optional[str] = None
    demo_url: Optional[str] = None
    notebook_url: Optional[str] = None
    evidence_sources: Optional[str] = None
    releases: Optional[List[Any]] = None
    status: Optional[ProjectStatusLiteral] = None
    is_featured: Optional[bool] = None
    image_url: Optional[str] = None
    notes: Optional[str] = None


class ProjectResponse(ProjectBase):
    id: str
    user_id: str
    created_at: datetime
    updated_at: datetime
    notes: Optional[str] = None

    class Config:
        from_attributes = True
