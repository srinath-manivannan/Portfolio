"""Shared test setup: every test starts from clean settings, limiters and store."""

from __future__ import annotations

from pathlib import Path
from typing import Iterator

import pytest

from app.core.config import get_settings
from app.core.store import reset_store_singleton
from app.features.admin.auth import session_manager
from app.features.contact import routes as contact_routes

_ENV_KEYS = (
    "ENV",
    "VERCEL",
    "VERCEL_ENV",
    "TRUST_PROXY_HEADERS",
    "RATE_LIMIT_RPM",
    "MAX_REQUEST_BYTES",
    "ADMIN_EMAIL",
    "ADMIN_PASSWORD",
    "ADMIN_PASSWORD_HASH",
    "SESSION_SECRET",
    "RESEND_API_KEY",
    "CONTACT_TO_EMAIL",
    "CONTACT_FROM_EMAIL",
    "CONTACT_LIMIT_PER_10MIN",
    "GEMINI_API_KEY",
    "GEMINI_MODEL",
    "OPENAI_API_KEY",
    "OPENAI_MODEL",
)


@pytest.fixture(autouse=True)
def clean_state(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    """No test reads the developer's environment or a store file left by another run."""
    for key in _ENV_KEYS:
        monkeypatch.delenv(key, raising=False)
    monkeypatch.setenv("PORTFOLIO_STORE_PATH", str(tmp_path / "store" / "portfolio_store.json"))
    get_settings.cache_clear()
    reset_store_singleton()
    session_manager.reset_all()
    contact_routes._inquiry_limiter = None
    yield
    get_settings.cache_clear()
    reset_store_singleton()
    session_manager.reset_all()
    contact_routes._inquiry_limiter = None
