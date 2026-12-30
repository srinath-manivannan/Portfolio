"""FastAPI application entrypoint for Srinath Manivannan's Portfolio API."""

from __future__ import annotations

import logging
import traceback
from typing import Any, Dict, List

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.core.config import get_settings
from app.core.responses import error_response, success_response
from app.core.security import (
    SecurityAndTelemetryMiddleware,
    SlidingWindowRateLimiter,
    scrub_text,
)
from app.features.admin.routes import router as admin_router
from app.features.contact.routes import router as contact_router
from app.features.extract.routes import router as extract_router
from app.features.portfolio.routes import router as portfolio_router
from app.features.rag.routes import router as rag_router
from app.features.search.routes import router as search_router
from app.features.voice.routes import router as voice_router
from app.features.warehouse.routes import router as warehouse_router

_HTTP_ERROR_CODES: Dict[int, str] = {
    400: "BAD_REQUEST",
    401: "UNAUTHORIZED",
    403: "FORBIDDEN",
    404: "NOT_FOUND",
    405: "METHOD_NOT_ALLOWED",
    413: "PAYLOAD_TOO_LARGE",
    429: "RATE_LIMITED",
}


def safe_validation_details(exc: RequestValidationError) -> List[Dict[str, Any]]:
    """Say which field failed and why, without echoing what the caller sent.

    Pydantic's raw errors carry the rejected input (a mistyped password would come back in
    the response) and can hold objects that do not serialise to JSON.
    """
    return [
        {
            "loc": [str(part) for part in err.get("loc", ())],
            "msg": str(err.get("msg", "")),
            "type": str(err.get("type", "")),
        }
        for err in exc.errors()
    ]


def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    settings = get_settings()
    logging.basicConfig(level=settings.log_level, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    # The HTTP client logs every outgoing request line at INFO. Calls to the email and AI
    # providers do not belong in this log; warnings and errors still get through.
    for noisy in ("httpx", "httpcore"):
        logging.getLogger(noisy).setLevel(logging.WARNING)

    app = FastAPI(
        title=settings.app_name,
        version=settings.api_version,
        # Interactive docs and the schema are a development aid; they are off in production.
        docs_url=None if settings.is_production else "/docs",
        openapi_url=None if settings.is_production else "/openapi.json",
        redoc_url=None,
    )

    limiter = SlidingWindowRateLimiter(settings.rate_limit_rpm)
    app.state.rate_limiter = limiter

    # Restricted CORS allowlist with credential support for HttpOnly owner session (Rules 89, 166)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "X-Request-ID", "Accept", "X-CSRF-Protection"],
    )
    app.add_middleware(SecurityAndTelemetryMiddleware, settings=settings, limiter=limiter)

    @app.exception_handler(RequestValidationError)
    async def validation_error_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
        return error_response(
            request,
            code="VALIDATION_ERROR",
            message="Request payload failed schema validation.",
            status_code=422,
            details=safe_validation_details(exc),
        )

    @app.exception_handler(StarletteHTTPException)
    async def http_error_handler(request: Request, exc: StarletteHTTPException) -> JSONResponse:
        # Same envelope as every other reply, so a client reads one error shape only.
        response = error_response(
            request,
            code=_HTTP_ERROR_CODES.get(exc.status_code, "HTTP_ERROR"),
            message=str(exc.detail),
            status_code=exc.status_code,
        )
        if exc.headers:
            response.headers.update(exc.headers)
        return response

    @app.exception_handler(Exception)
    async def unhandled_error_handler(request: Request, exc: Exception) -> JSONResponse:
        # Where it happened (file and line) plus the scrubbed message: enough to debug,
        # and a key that slipped into an error text does not reach the log.
        where = "".join(traceback.format_tb(exc.__traceback__)[-3:]).strip()
        logging.getLogger("portfolio.api").error(
            "Unhandled error type=%s message=%s\n%s",
            type(exc).__name__,
            scrub_text(str(exc))[:300],
            where,
        )
        return error_response(
            request,
            code="INTERNAL_ERROR",
            message="An unexpected server error occurred.",
            status_code=500,
        )

    @app.get("/healthz", tags=["health"])
    async def healthz(request: Request) -> JSONResponse:
        return success_response(request, {"status": "ok", "version": settings.api_version})

    @app.get("/readyz", tags=["health"])
    async def readyz(request: Request) -> JSONResponse:
        return success_response(
            request,
            {
                "status": "ready",
                "vectorEngine": "embedded-hybrid-bm25-cosine",
            },
        )

    prefix = settings.api_prefix
    # Payload cap, second line (Rule 29): FastAPI counts the body bytes each route actually
    # receives, so a chunked request with no Content-Length is refused with HTTP 413 too.
    body_cap = settings.max_request_bytes
    for router in (
        admin_router,
        portfolio_router,
        search_router,
        rag_router,
        extract_router,
        voice_router,
        warehouse_router,
        contact_router,
    ):
        app.include_router(router, prefix=prefix, max_body_size=body_cap)

    return app


app = create_app()
