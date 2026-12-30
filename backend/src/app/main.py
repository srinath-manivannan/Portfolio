"""FastAPI application entrypoint for Srinath Manivannan's Portfolio API."""

from __future__ import annotations

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import get_settings
from app.core.responses import error_response, success_response
from app.core.security import SecurityAndTelemetryMiddleware, SlidingWindowRateLimiter
from app.features.admin.routes import router as admin_router
from app.features.contact.routes import router as contact_router
from app.features.extract.routes import router as extract_router
from app.features.portfolio.routes import router as portfolio_router
from app.features.rag.routes import router as rag_router
from app.features.search.routes import router as search_router
from app.features.voice.routes import router as voice_router
from app.features.warehouse.routes import router as warehouse_router


def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    settings = get_settings()
    logging.basicConfig(level=settings.log_level, format="%(asctime)s %(levelname)s %(name)s %(message)s")

    app = FastAPI(
        title=settings.app_name,
        version=settings.api_version,
        docs_url="/docs" if settings.env != "production" else None,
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
            details=exc.errors(),
        )

    @app.exception_handler(Exception)
    async def unhandled_error_handler(request: Request, exc: Exception) -> JSONResponse:
        logging.getLogger("portfolio.api").error("Unhandled error type=%s", type(exc).__name__)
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
                "vectorEngine": "pinecone" if settings.has_pinecone else "embedded-hybrid-bm25-cosine",
            },
        )

    prefix = settings.api_prefix
    app.include_router(admin_router, prefix=prefix)
    app.include_router(portfolio_router, prefix=prefix)
    app.include_router(search_router, prefix=prefix)
    app.include_router(rag_router, prefix=prefix)
    app.include_router(extract_router, prefix=prefix)
    app.include_router(voice_router, prefix=prefix)
    app.include_router(warehouse_router, prefix=prefix)
    app.include_router(contact_router, prefix=prefix)

    return app


app = create_app()
