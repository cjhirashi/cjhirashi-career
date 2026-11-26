"""
Career domain (v2), Dominio 1: Identidad Profesional.

Aggregates CRUD routers for: identity, competencies, certifications, target_roles,
work_history, achievements, projects.
"""
# ============================================================================
# Imports
# ============================================================================
from fastapi import APIRouter

from models.identity import Identity
from models.competencies import Competency
from models.certification import Certification
from models.target_role import TargetRole
from models.work_history import WorkHistory
from models.achievement import Achievement
from models.project import Project

from schemas.career_identity import (
    IdentityCreate, IdentityUpdate, IdentityResponse,
    CompetencyCreate, CompetencyUpdate, CompetencyResponse,
    CertificationCreate, CertificationUpdate, CertificationResponse,
    TargetRoleCreate, TargetRoleUpdate, TargetRoleResponse,
    WorkHistoryCreate, WorkHistoryUpdate, WorkHistoryResponse,
    AchievementCreate, AchievementUpdate, AchievementResponse,
    ProjectCreate, ProjectUpdate, ProjectResponse,
)

from routes.career_common import build_crud_router

# ============================================================================
# Router principal
# ============================================================================
router = APIRouter(prefix="/career", tags=["Career - Identity"])

# ============================================================================
# Identidad profesional
# ============================================================================
router.include_router(build_crud_router(
    prefix="/identity", tags=["Career - Identity"], model=Identity,
    create_schema=IdentityCreate, update_schema=IdentityUpdate,
    response_schema=IdentityResponse, entity_name="identity",
))

# ============================================================================
# Competencias y certificaciones
# ============================================================================
router.include_router(build_crud_router(
    prefix="/competencies", tags=["Career - Identity"], model=Competency,
    create_schema=CompetencyCreate, update_schema=CompetencyUpdate,
    response_schema=CompetencyResponse, entity_name="competency",
))

router.include_router(build_crud_router(
    prefix="/certifications", tags=["Career - Identity"], model=Certification,
    create_schema=CertificationCreate, update_schema=CertificationUpdate,
    response_schema=CertificationResponse, entity_name="certification",
))

# ============================================================================
# Roles y experiencia laboral
# ============================================================================
router.include_router(build_crud_router(
    prefix="/target-roles", tags=["Career - Identity"], model=TargetRole,
    create_schema=TargetRoleCreate, update_schema=TargetRoleUpdate,
    response_schema=TargetRoleResponse, entity_name="target role",
))

router.include_router(build_crud_router(
    prefix="/work-history", tags=["Career - Identity"], model=WorkHistory,
    create_schema=WorkHistoryCreate, update_schema=WorkHistoryUpdate,
    response_schema=WorkHistoryResponse, entity_name="work history entry",
))

# ============================================================================
# Logros
# ============================================================================
router.include_router(build_crud_router(
    prefix="/achievements", tags=["Career - Identity"], model=Achievement,
    create_schema=AchievementCreate, update_schema=AchievementUpdate,
    response_schema=AchievementResponse, entity_name="achievement",
))

# ============================================================================
# Proyectos
# ============================================================================
router.include_router(build_crud_router(
    prefix="/projects", tags=["Career - Identity"], model=Project,
    create_schema=ProjectCreate, update_schema=ProjectUpdate,
    response_schema=ProjectResponse, entity_name="project",
))
