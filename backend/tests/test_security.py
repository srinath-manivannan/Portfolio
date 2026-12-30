"""OWASP & 217-Rule security tests for the Portfolio FastAPI backend."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.core.security import SECURITY_HEADERS, scrub_text
from app.main import app

client = TestClient(app)


def test_owasp_security_headers_and_request_id() -> None:
    res = client.get("/api/v1/portfolio/profile")
    assert res.status_code == 200
    assert res.headers.get("X-Request-ID")
    for header_name, expected in SECURITY_HEADERS.items():
        assert res.headers.get(header_name) == expected


def test_cors_blocks_unapproved_origin() -> None:
    res = client.options(
        "/api/v1/search/query",
        headers={
            "Origin": "https://evil-attacker.example",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert res.headers.get("access-control-allow-origin") != "https://evil-attacker.example"


def test_cors_allows_configured_origin() -> None:
    res = client.options(
        "/api/v1/search/query",
        headers={
            "Origin": "http://localhost:8080",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert res.headers.get("access-control-allow-origin") == "http://localhost:8080"


def test_strict_schema_rejects_extra_fields() -> None:
    res = client.post(
        "/api/v1/search/query",
        json={"query": "phone", "scope": "catalog", "role": "admin"},
    )
    assert res.status_code == 422
    assert res.json()["ok"] is False
    assert res.json()["error"]["code"] == "VALIDATION_ERROR"


def test_oversized_payload_rejected_with_413() -> None:
    big_text = "A" * 300_000
    res = client.post(
        "/api/v1/search/query",
        content=big_text,
        headers={"Content-Type": "application/json"},
    )
    assert res.status_code == 413
    assert res.json()["error"]["code"] == "PAYLOAD_TOO_LARGE"


def test_log_secret_redaction() -> None:
    sample = "token=sk-1234567890abcdef123456 and Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9"
    cleaned = scrub_text(sample)
    assert "sk-1234567890abcdef123456" not in cleaned
    assert "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9" not in cleaned
    assert "[REDACTED]" in cleaned


def test_rate_limiter_enforces_429() -> None:
    limiter = app.state.rate_limiter
    limiter.reset()
    original_limit = limiter.limit
    limiter.limit = 3
    try:
        statuses = [client.get("/api/v1/portfolio/experience").status_code for _ in range(4)]
        assert statuses[:3] == [200, 200, 200]
        assert statuses[3] == 429
    finally:
        limiter.limit = original_limit
        limiter.reset()
