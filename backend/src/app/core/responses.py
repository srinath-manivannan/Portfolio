"""Standardized API response envelope and error types (Rule 25)."""

from __future__ import annotations

import time
from typing import Any, Generic, Optional, TypeVar

from fastapi import Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel

T = TypeVar("T")


class ApiMeta(BaseModel):
    """Metadata attached to every API reply."""

    requestId: str
    latencyMs: float
    engine: str = "fastapi-v2"


class ApiErrorDetail(BaseModel):
    """Structured error detail."""

    code: str
    message: str
    details: Optional[Any] = None


class ApiResponse(BaseModel, Generic[T]):
    """Consistent success envelope."""

    ok: bool = True
    data: T
    meta: ApiMeta


class ApiErrorResponse(BaseModel):
    """Consistent error envelope."""

    ok: bool = False
    error: ApiErrorDetail
    meta: ApiMeta


def get_request_id(request: Request) -> str:
    return getattr(request.state, "request_id", "unknown")


def get_elapsed_ms(request: Request) -> float:
    started = getattr(request.state, "started_at", time.perf_counter())
    return round((time.perf_counter() - started) * 1000.0, 2)


def success_response(
    request: Request,
    data: Any,
    status_code: int = 200,
    engine: str = "fastapi-v2",
) -> JSONResponse:
    """Build standard success JSONResponse."""
    payload = {
        "ok": True,
        "data": data,
        "meta": {
            "requestId": get_request_id(request),
            "latencyMs": get_elapsed_ms(request),
            "engine": engine,
        },
    }
    return JSONResponse(status_code=status_code, content=payload)


def error_response(
    request: Request,
    code: str,
    message: str,
    status_code: int = 400,
    details: Any = None,
) -> JSONResponse:
    """Build standard error JSONResponse."""
    payload = {
        "ok": False,
        "error": {
            "code": code,
            "message": message,
            "details": details,
        },
        "meta": {
            "requestId": get_request_id(request),
            "latencyMs": get_elapsed_ms(request),
            "engine": "fastapi-v2",
        },
    }
    return JSONResponse(status_code=status_code, content=payload)
