"""Portfolio routes & controllers (Rules 20, 21)."""

from __future__ import annotations

from fastapi import APIRouter, Query, Request
from fastapi.responses import JSONResponse

from app.core.config import get_settings
from app.core.responses import success_response
from app.features.portfolio.repository import PortfolioRepository
from app.features.portfolio.service import PortfolioService

router = APIRouter(prefix="/portfolio", tags=["portfolio"])


def _get_service() -> PortfolioService:
    return PortfolioService(PortfolioRepository(), get_settings())


@router.get("/profile")
async def get_profile(request: Request) -> JSONResponse:
    return success_response(request, _get_service().get_profile_bundle())


@router.get("/experience")
async def get_experience(request: Request) -> JSONResponse:
    return success_response(request, _get_service().get_experience())


@router.get("/projects")
async def get_projects(
    request: Request,
    category: str | None = Query(default=None, max_length=60),
) -> JSONResponse:
    return success_response(request, _get_service().get_projects(category))


@router.get("/repos")
async def get_repos(
    request: Request,
    category: str | None = Query(default=None, max_length=60),
) -> JSONResponse:
    return success_response(request, _get_service().get_repos(category))


@router.get("/skills")
async def get_skills(
    request: Request,
    role: str | None = Query(default=None, max_length=40),
) -> JSONResponse:
    return success_response(request, _get_service().get_skills(role))


@router.get("/security-posture")
async def get_security_posture(request: Request) -> JSONResponse:
    return success_response(request, _get_service().get_security_posture())
