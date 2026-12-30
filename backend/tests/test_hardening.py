"""Tests for the hardening pass: client address, limits, error shapes, body cap, docs."""

from __future__ import annotations

from typing import Iterator

import pytest
from fastapi import Request
from fastapi.testclient import TestClient

from app.core.client_ip import get_client_ip
from app.core.config import get_settings
from app.core.security import SlidingWindowRateLimiter, resolve_request_id, scrub_text
from app.main import create_app


def _request(headers: dict[str, str], peer: str = "10.0.0.9") -> Request:
    raw = [(k.lower().encode(), v.encode()) for k, v in headers.items()]
    return Request({"type": "http", "headers": raw, "client": (peer, 1234)})


# ---------------------------------------------------------------- client address


def test_forwarded_headers_are_ignored_unless_a_proxy_is_trusted() -> None:
    req = _request({"X-Forwarded-For": "203.0.113.7", "X-Real-IP": "203.0.113.7"})
    assert get_client_ip(req, trust_proxy_headers=False) == "10.0.0.9"


def test_trusted_proxy_address_comes_from_real_ip_then_last_forwarded_hop() -> None:
    assert get_client_ip(_request({"X-Real-IP": "203.0.113.7"}), True) == "203.0.113.7"
    # The client can put anything first; the proxy appends the address it really saw.
    spoofed = _request({"X-Forwarded-For": "1.2.3.4, 198.51.100.20"})
    assert get_client_ip(spoofed, True) == "198.51.100.20"
    ipv6 = _request({"X-Forwarded-For": "2001:DB8::1"})
    assert get_client_ip(ipv6, True) == "2001:db8::1"


def test_a_forwarded_value_that_is_not_an_address_falls_back_to_the_peer() -> None:
    for junk in ("<script>", "not-an-ip", "", "999.1.1.1"):
        assert get_client_ip(_request({"X-Real-IP": junk, "X-Forwarded-For": junk}), True) == "10.0.0.9"


def test_rate_limit_counts_each_visitor_separately_behind_a_proxy(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setenv("RATE_LIMIT_RPM", "10")
    get_settings.cache_clear()
    client = TestClient(create_app())
    path = "/api/v1/portfolio/experience"
    first = [client.get(path, headers={"X-Real-IP": "203.0.113.1"}).status_code for _ in range(11)]
    assert first[:10] == [200] * 10 and first[10] == 429
    # A second visitor behind the same proxy is not affected by the first one's burst.
    assert client.get(path, headers={"X-Real-IP": "203.0.113.2"}).status_code == 200


def test_without_a_trusted_proxy_a_forged_header_cannot_dodge_the_limit(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("RATE_LIMIT_RPM", "10")
    get_settings.cache_clear()
    client = TestClient(create_app())
    path = "/api/v1/portfolio/experience"
    statuses = [
        client.get(path, headers={"X-Forwarded-For": f"203.0.113.{i}"}).status_code
        for i in range(11)
    ]
    assert statuses[10] == 429


# ---------------------------------------------------------------- limiter memory


def test_limiter_forgets_quiet_keys_instead_of_growing_forever() -> None:
    limiter = SlidingWindowRateLimiter(5, window_seconds=60.0, max_keys=100)
    for i in range(1000):
        assert limiter.allow(f"198.51.100.{i}")[0] is True
    assert limiter.tracked_keys() <= 100
    # A key that is still tracked keeps its count.
    for _ in range(4):
        limiter.allow("198.51.100.999")
    assert limiter.allow("198.51.100.999") == (False, 60) or limiter.allow("198.51.100.999")[0] is False


def test_limiter_reports_how_long_to_wait() -> None:
    limiter = SlidingWindowRateLimiter(2, window_seconds=30.0)
    assert limiter.allow("a") == (True, 0)
    assert limiter.allow("a") == (True, 0)
    allowed, retry_after = limiter.allow("a")
    assert allowed is False and 1 <= retry_after <= 30
    assert limiter.allow("b") == (True, 0)


# ---------------------------------------------------------------- request ID and logs


@pytest.mark.parametrize("incoming", ["abc-123", "req_01.A", "a" * 64])
def test_well_formed_request_ids_are_kept(incoming: str) -> None:
    assert resolve_request_id(incoming) == incoming


@pytest.mark.parametrize(
    "incoming", ["", "a" * 65, "abc-<script>", "id with space", "id\tx", 'id"quote', "ünï-code"]
)
def test_unsafe_request_ids_are_replaced(incoming: str) -> None:
    fresh = resolve_request_id(incoming)
    assert fresh != incoming and len(fresh) == 16 and fresh.isalnum()


def test_request_id_round_trip_over_http() -> None:
    client = TestClient(create_app())
    assert client.get("/healthz", headers={"X-Request-ID": "trace-42"}).headers["x-request-id"] == "trace-42"
    replaced = client.get("/healthz", headers={"X-Request-ID": "bad id <x>"}).headers["x-request-id"]
    assert replaced != "bad id <x>" and len(replaced) == 16


def test_email_api_keys_are_scrubbed_from_logs() -> None:
    assert "re_AbCdEf123456789" not in scrub_text("key=re_AbCdEf123456789 failed")


# ---------------------------------------------------------------- error shapes


@pytest.fixture()
def client() -> Iterator[TestClient]:
    yield TestClient(create_app())


def test_every_http_error_uses_the_same_envelope(client: TestClient) -> None:
    missing = client.get("/api/v1/no-such-route")
    assert missing.status_code == 404
    assert missing.json()["ok"] is False
    assert missing.json()["error"]["code"] == "NOT_FOUND"
    assert missing.json()["meta"]["requestId"]

    wrong_method = client.delete("/api/v1/portfolio/profile")
    assert wrong_method.status_code == 405
    assert wrong_method.json()["error"]["code"] == "METHOD_NOT_ALLOWED"

    unauthenticated = client.get("/api/v1/admin/audit-log")
    assert unauthenticated.status_code == 401
    assert unauthenticated.json()["error"] == {
        "code": "UNAUTHORIZED",
        "message": "Owner authentication required.",
        "details": None,
    }


def test_validation_errors_do_not_echo_what_the_caller_sent(client: TestClient) -> None:
    secret = "my-real-password-typed-into-the-wrong-box"  # noqa: S105 - made-up test value
    res = client.post("/api/v1/admin/login", json={"email": "x", "password": secret, "extra": secret})
    assert res.status_code == 422
    assert secret not in res.text
    details = res.json()["error"]["details"]
    assert details and all(set(item) == {"loc", "msg", "type"} for item in details)
    assert ["body", "email"] in [item["loc"] for item in details]


def test_malformed_json_is_a_clean_422(client: TestClient) -> None:
    res = client.post(
        "/api/v1/search/query", content=b'{"query": ', headers={"Content-Type": "application/json"}
    )
    assert res.status_code == 422
    assert res.json()["error"]["code"] == "VALIDATION_ERROR"


# ---------------------------------------------------------------- body cap


def test_declared_oversized_body_is_refused_and_never_parsed(client: TestClient) -> None:
    res = client.post(
        "/api/v1/search/query",
        content=b"A" * 300_000,
        headers={"Content-Type": "application/json"},
    )
    assert res.status_code == 413
    assert res.json()["error"]["code"] == "PAYLOAD_TOO_LARGE"


def test_chunked_oversized_body_without_content_length_is_refused(client: TestClient) -> None:
    def chunks() -> Iterator[bytes]:
        yield b'{"query": "'
        for _ in range(40):
            yield b"A" * 10_000
        yield b'"}'

    res = client.post(
        "/api/v1/search/query", content=chunks(), headers={"Content-Type": "application/json"}
    )
    assert "content-length" not in {k.lower() for k in res.request.headers}
    assert res.status_code == 413
    assert res.json()["error"]["code"] == "PAYLOAD_TOO_LARGE"


# ---------------------------------------------------------------- docs


@pytest.mark.parametrize(
    ("variables", "expected"),
    [
        ({}, "development"),
        ({"ENV": "production"}, "production"),
        ({"VERCEL": "1", "VERCEL_ENV": "production"}, "production"),
        ({"VERCEL": "1", "VERCEL_ENV": "preview"}, "preview"),
        # Vercel without its own name for the deployment: the production rules are in force.
        ({"VERCEL": "1"}, "production"),
        # The live site has no ENV setting. It used to show "development" for that reason.
        ({"VERCEL": "1", "VERCEL_ENV": "production", "ENV": "development"}, "production"),
    ],
)
def test_the_api_names_the_environment_it_really_runs_in(
    monkeypatch: pytest.MonkeyPatch, variables: dict[str, str], expected: str
) -> None:
    for name in ("ENV", "VERCEL", "VERCEL_ENV"):
        monkeypatch.delenv(name, raising=False)
    for name, value in variables.items():
        monkeypatch.setenv(name, value)
    get_settings.cache_clear()
    facts = TestClient(create_app()).get("/api/v1/portfolio/security-posture").json()["data"]
    assert facts["environment"] == expected
    # The name and the rules go together: the API docs are open only under "development".
    assert facts["apiDocsEnabled"] is (expected == "development")


def test_api_docs_are_off_in_production_and_on_vercel(monkeypatch: pytest.MonkeyPatch) -> None:
    dev = TestClient(create_app())
    assert dev.get("/openapi.json").status_code == 200

    for name, value in (("ENV", "production"), ("VERCEL", "1")):
        monkeypatch.delenv("ENV", raising=False)
        monkeypatch.delenv("VERCEL", raising=False)
        monkeypatch.setenv(name, value)
        get_settings.cache_clear()
        prod = TestClient(create_app())
        assert prod.get("/openapi.json").status_code == 404
        assert prod.get("/docs").status_code == 404
