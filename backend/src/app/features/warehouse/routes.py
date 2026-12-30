"""Warehouse route handlers."""

from __future__ import annotations

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from app.core.responses import success_response
from app.features.warehouse.schemas import FitCheckRequest
from app.features.warehouse.service import WarehouseService

router = APIRouter(prefix="/warehouse", tags=["warehouse"])
_service = WarehouseService()


@router.get("/layout")
async def get_layout(request: Request) -> JSONResponse:
    return success_response(request, _service.get_layout())


@router.post("/fit-check")
async def check_fit(request: Request, body: FitCheckRequest) -> JSONResponse:
    return success_response(request, _service.check_fit(body), engine="volumetric-solver")
