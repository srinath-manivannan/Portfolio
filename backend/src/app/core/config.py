"""Single validated configuration module.

Reads strictly from environment variables without bundling secrets.
"""

from __future__ import annotations

import hashlib
import os
import secrets
from functools import lru_cache
from typing import List

from pydantic import BaseModel, Field

_EPHEMERAL_SESSION_SECRET = secrets.token_hex(32)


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
    # True when a reverse proxy in front of the app sets X-Real-IP / X-Forwarded-For.
    trust_proxy_headers: bool = Field(default=False)
    on_vercel: bool = Field(default=False)
    # Vercel's own name for a deployment: "production" for the live site, "preview" for a branch.
    vercel_env: str = Field(default="")

    # Contact form delivery (optional). Without an API key the site hands the visitor an
    # email draft instead of pretending the message was delivered.
    resend_api_key: str = Field(default="")
    contact_to_email: str = Field(default="")
    contact_from_email: str = Field(default="Portfolio contact <onboarding@resend.dev>")
    contact_limit_per_10min: int = Field(default=3, ge=1, le=60)

    # Owner-only Admin CMS auth (there is no built-in default password)
    admin_email: str = Field(default="srinathmpro2001@gmail.com")
    admin_password: str = Field(default="")
    admin_password_hash: str = Field(default="")
    session_secret: str = Field(default="")
    session_ttl_minutes: int = Field(default=60, ge=5, le=720)
    store_path: str = Field(default="data_store/portfolio_store.json")

    # Model names have no default on purpose: providers retire models, and a name typed in
    # here would go stale. A provider counts as set up only with both a key and a model.
    gemini_api_key: str = Field(default="")
    gemini_model: str = Field(default="")
    openai_api_key: str = Field(default="")
    openai_model: str = Field(default="")

    @property
    def has_gemini(self) -> bool:
        return bool(self.gemini_api_key.strip() and self.gemini_model.strip())

    @property
    def has_openai(self) -> bool:
        return bool(self.openai_api_key.strip() and self.openai_model.strip())

    @property
    def has_contact_delivery(self) -> bool:
        return bool(self.resend_api_key.strip() and self.contact_recipient)

    @property
    def contact_recipient(self) -> str:
        return self.contact_to_email.strip() or self.admin_email.strip()

    @property
    def is_production(self) -> bool:
        return self.env == "production" or self.on_vercel

    @property
    def environment_name(self) -> str:
        """The name of the environment the API runs in, as the Security page shows it.

        On Vercel the ENV setting is not what decides: the production rules are in force on
        every deployment there, and Vercel itself says whether a deployment is the live one
        or a preview. Reporting ENV there showed "development" on the live site.
        """
        if self.on_vercel:
            return self.vercel_env.strip().lower() or "production"
        return self.env

    @property
    def admin_configured(self) -> bool:
        return bool(self.admin_password.strip() or self.admin_password_hash.strip())

    @property
    def effective_session_secret(self) -> str:
        if self.session_secret.strip():
            return self.session_secret.strip()
        if self.admin_configured:
            seed = self.admin_password_hash.strip() or self.admin_password.strip()
            return hashlib.sha256(f"sm-owner-session:{seed}".encode("utf-8")).hexdigest()
        return _EPHEMERAL_SESSION_SECRET


def _default_origins() -> List[str]:
    origins = [
        "http://localhost:8080",
        "http://127.0.0.1:8080",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://srinath-portfolio-jet.vercel.app",
    ]
    vercel_url = os.getenv("VERCEL_URL", "").strip().rstrip("/")
    if vercel_url:
        host = vercel_url if vercel_url.startswith("http") else f"https://{vercel_url}"
        if host not in origins:
            origins.append(host)
    return origins


def _parse_origins(raw: str | None) -> List[str]:
    if not raw:
        return _default_origins()
    return [origin.strip().rstrip("/") for origin in raw.split(",") if origin.strip()]


def _flag(name: str) -> bool:
    return os.getenv(name, "").strip().lower() in ("1", "true", "yes", "on")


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
        # Vercel always sits in front of the function and overwrites the forwarded headers.
        trust_proxy_headers=_flag("TRUST_PROXY_HEADERS") or _flag("VERCEL"),
        on_vercel=_flag("VERCEL"),
        vercel_env=os.getenv("VERCEL_ENV", ""),
        resend_api_key=os.getenv("RESEND_API_KEY", ""),
        contact_to_email=os.getenv("CONTACT_TO_EMAIL", ""),
        contact_from_email=os.getenv(
            "CONTACT_FROM_EMAIL", "Portfolio contact <onboarding@resend.dev>"
        ),
        contact_limit_per_10min=int(os.getenv("CONTACT_LIMIT_PER_10MIN", "3")),
        admin_email=os.getenv("ADMIN_EMAIL", "srinathmpro2001@gmail.com").strip().lower(),
        admin_password=os.getenv("ADMIN_PASSWORD", ""),
        admin_password_hash=os.getenv("ADMIN_PASSWORD_HASH", ""),
        session_secret=os.getenv("SESSION_SECRET", ""),
        session_ttl_minutes=int(os.getenv("SESSION_TTL_MINUTES", "60")),
        store_path=os.getenv("PORTFOLIO_STORE_PATH", "data_store/portfolio_store.json"),
        gemini_api_key=os.getenv("GEMINI_API_KEY", ""),
        gemini_model=os.getenv("GEMINI_MODEL", ""),
        openai_api_key=os.getenv("OPENAI_API_KEY", ""),
        openai_model=os.getenv("OPENAI_MODEL", ""),
    )
