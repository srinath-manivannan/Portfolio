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


@router.get("/snapshot")
async def get_snapshot(request: Request) -> JSONResponse:
    response = success_response(request, _get_service().get_snapshot())
    # Public data, the same for every visitor: a CDN may keep it for a minute and serve a
    # slightly old copy while it fetches a new one. Browsers always ask again.
    response.headers["Cache-Control"] = "public, max-age=0, s-maxage=60, stale-while-revalidate=600"
    return response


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
