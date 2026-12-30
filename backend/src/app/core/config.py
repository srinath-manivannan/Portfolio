"""Single validated configuration module (Rule 86).

Reads strictly from environment variables without bundling secrets.
"""

from __future__ import annotations

import os
from functools import lru_cache
from typing import List

from pydantic import BaseModel, Field


class Settings(BaseModel):
    """Validated runtime settings."""

    app_name: str = Field(default="Srinath Manivannan Portfolio API")
    api_version: str = Field(default="2.0.0")
    api_prefix: str = Field(default="/api/v1")
    env: str = Field(default="development")
    port: int = Field(default=8000, ge=1, le=65535)
    log_level: str = Field(default="INFO")
    cors_origins: List[str] = Field(
        default_factory=lambda: [
            "http://localhost:8080",
            "http://127.0.0.1:8080",
            "http://localhost:4173",
            "http://127.0.0.1:4173",
            "http://localhost:5173",
            "http://127.0.0.1:5173",
        ]
    )
    rate_limit_rpm: int = Field(default=120, ge=10, le=5000)
    max_request_bytes: int = Field(default=262144, ge=4096, le=2097152)

    gemini_api_key: str = Field(default="")
    gemini_model: str = Field(default="gemini-2.0-flash")
    openai_api_key: str = Field(default="")
    openai_model: str = Field(default="gpt-4o-mini")
    pinecone_api_key: str = Field(default="")
    pinecone_index_host: str = Field(default="")
    sentry_dsn: str = Field(default="")

    @property
    def has_gemini(self) -> bool:
        return bool(self.gemini_api_key.strip())

    @property
    def has_openai(self) -> bool:
        return bool(self.openai_api_key.strip())

    @property
    def has_pinecone(self) -> bool:
        return bool(self.pinecone_api_key.strip() and self.pinecone_index_host.strip())


def _parse_origins(raw: str | None) -> List[str]:
    if not raw:
        return [
            "http://localhost:8080",
            "http://127.0.0.1:8080",
            "http://localhost:4173",
            "http://127.0.0.1:4173",
            "http://localhost:5173",
            "http://127.0.0.1:5173",
        ]
    return [origin.strip().rstrip("/") for origin in raw.split(",") if origin.strip()]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached validated Settings instance."""
    return Settings(
        env=os.getenv("ENV", "development"),
        port=int(os.getenv("PORT", "8000")),
        log_level=os.getenv("LOG_LEVEL", "INFO"),
        cors_origins=_parse_origins(os.getenv("CORS_ORIGINS")),
        rate_limit_rpm=int(os.getenv("RATE_LIMIT_RPM", "120")),
        max_request_bytes=int(os.getenv("MAX_REQUEST_BYTES", "262144")),
        gemini_api_key=os.getenv("GEMINI_API_KEY", ""),
        gemini_model=os.getenv("GEMINI_MODEL", "gemini-2.0-flash"),
        openai_api_key=os.getenv("OPENAI_API_KEY", ""),
        openai_model=os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
        pinecone_api_key=os.getenv("PINECONE_API_KEY", ""),
        pinecone_index_host=os.getenv("PINECONE_INDEX_HOST", ""),
        sentry_dsn=os.getenv("SENTRY_DSN", ""),
    )
