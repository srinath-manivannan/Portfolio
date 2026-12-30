"""Security & CRUD tests for owner-only Admin Login & Live CMS."""

from __future__ import annotations

import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.core.store import reset_store_singleton
from app.features.admin.auth import AdminSessionManager, session_manager
from app.main import create_app


@pytest.fixture()
def admin_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    store_file = tmp_path / "portfolio_store.json"
    monkeypatch.setenv("ADMIN_EMAIL", "srinathmpro2001@gmail.com")
    monkeypatch.setenv("ADMIN_PASSWORD", "test-owner-secret-99!")
    monkeypatch.setenv("SESSION_SECRET", "unit-test-signing-key-32-bytes-ok!")
    monkeypatch.setenv("PORTFOLIO_STORE_PATH", str(store_file))
    get_settings.cache_clear()
    reset_store_singleton()
    session_manager.reset_all()
    client = TestClient(create_app())
    yield client
    get_settings.cache_clear()
    reset_store_singleton()
    session_manager.reset_all()
    os.environ.pop("ADMIN_PASSWORD", None)


def test_admin_endpoints_reject_unauthenticated(admin_client: TestClient) -> None:
    resp = admin_client.put(
        "/api/v1/admin/profile",
        json={"headline": "Hacked"},
        headers={"X-CSRF-Protection": "1"},
    )
    assert resp.status_code == 401
    assert admin_client.get("/api/v1/admin/audit-log").status_code == 401


def test_admin_login_csrf_crud_and_logout_flow(admin_client: TestClient) -> None:
    # Wrong password returns 401
    bad = admin_client.post(
        "/api/v1/admin/login",
        json={"email": "srinathmpro2001@gmail.com", "password": "wrong-password"},
    )
    assert bad.status_code == 401

    # Valid owner login sets HttpOnly cookie
    ok = admin_client.post(
        "/api/v1/admin/login",
        json={"email": "srinathmpro2001@gmail.com", "password": "test-owner-secret-99!"},
    )
    assert ok.status_code == 200
    assert ok.json()["data"]["authenticated"] is True
    assert "HttpOnly" in ok.headers.get("set-cookie", "")

    # Missing CSRF header on mutation returns 403
    no_csrf = admin_client.put(
        "/api/v1/admin/profile",
        json={"headline": "Principal AI Architect"},
    )
    assert no_csrf.status_code == 403

    # Update profile and verify public API reflects it immediately
    upd = admin_client.put(
        "/api/v1/admin/profile",
        json={"headline": "Principal AI Architect"},
        headers={"X-CSRF-Protection": "1"},
    )
    assert upd.status_code == 200
    pub_profile = admin_client.get("/api/v1/portfolio/profile")
    assert pub_profile.json()["data"]["headline"] == "Principal AI Architect"

    # Create, update, and delete a project live
    created = admin_client.post(
        "/api/v1/admin/projects",
        json={
            "id": "demo-live-edit",
            "title": "Demo Live Project",
            "org": "Owner CMS",
            "period": "2026",
            "category": "AI",
            "tagline": "Created directly via owner-only FastAPI CMS.",
            "impact": ["Instant live update"],
            "stack": ["FastAPI", "React"],
            "labRoute": "/systems",
        },
        headers={"X-CSRF-Protection": "1"},
    )
    assert created.status_code == 201
    assert any(p["id"] == "demo-live-edit" for p in admin_client.get("/api/v1/portfolio/projects").json()["data"])

    deleted = admin_client.delete(
        "/api/v1/admin/projects/demo-live-edit",
        headers={"X-CSRF-Protection": "1"},
    )
    assert deleted.status_code == 200
    assert all(p["id"] != "demo-live-edit" for p in admin_client.get("/api/v1/portfolio/projects").json()["data"])

    # Audit trail records owner actions
    audit = admin_client.get("/api/v1/admin/audit-log")
    assert audit.status_code == 200
    assert len(audit.json()["data"]) >= 3

    # Logout revokes server session immediately
    out = admin_client.post("/api/v1/admin/logout", headers={"X-CSRF-Protection": "1"})
    assert out.status_code == 200
    assert admin_client.get("/api/v1/admin/audit-log").status_code == 401


def test_admin_lockout_after_repeated_failures(admin_client: TestClient) -> None:
    for _ in range(5):
        r = admin_client.post(
            "/api/v1/admin/login",
            json={"email": "srinathmpro2001@gmail.com", "password": "bad"},
        )
        assert r.status_code == 401
    locked = admin_client.post(
        "/api/v1/admin/login",
        json={"email": "srinathmpro2001@gmail.com", "password": "test-owner-secret-99!"},
    )
    assert locked.status_code == 429


def test_stateless_session_survives_cold_start(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ADMIN_PASSWORD", "stateless-secret-check!")
    monkeypatch.delenv("SESSION_SECRET", raising=False)
    get_settings.cache_clear()
    settings = get_settings()
    mgr_a = AdminSessionManager()
    cookie, created = mgr_a.create_session("srinathmpro2001@gmail.com", settings)
    mgr_b = AdminSessionManager()
    verified = mgr_b.get_session(cookie, settings)
    assert verified is not None
    assert verified.email == created.email
    assert verified.session_id == created.session_id
    get_settings.cache_clear()


# ------------------------------------------------------------------ hardening pass

OWNER = "srinathmpro2001@gmail.com"
PASSWORD = "test-owner-secret-99!"  # noqa: S105 - test value, set through the environment
CSRF = {"X-CSRF-Protection": "1"}


def _login(client: TestClient) -> None:
    ok = client.post("/api/v1/admin/login", json={"email": OWNER, "password": PASSWORD})
    assert ok.status_code == 200


def test_password_with_non_ascii_characters_is_a_clean_401_not_a_crash(
    admin_client: TestClient,
) -> None:
    res = admin_client.post(
        "/api/v1/admin/login", json={"email": OWNER, "password": "pässwörd-தமிழ்-🔑"}
    )
    assert res.status_code == 401
    assert res.json()["error"]["code"] == "INVALID_CREDENTIALS"


def test_non_ascii_owner_password_can_log_in(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ADMIN_PASSWORD", "ரகசியம்-secret-🔑")
    monkeypatch.setenv("SESSION_SECRET", "unit-test-signing-key-32-bytes-ok!")
    get_settings.cache_clear()
    client = TestClient(create_app())
    res = client.post("/api/v1/admin/login", json={"email": OWNER, "password": "ரகசியம்-secret-🔑"})
    assert res.status_code == 200


def test_forged_or_garbled_session_cookies_are_refused(admin_client: TestClient) -> None:
    for forged in ("no-dot-at-all", "abc.def", "e30.0000", ".", "a" * 5000):
        admin_client.cookies.set("sm_owner_session", forged)
        res = admin_client.get("/api/v1/admin/audit-log")
        assert res.status_code == 401, forged
    admin_client.cookies.clear()
    # A cookie with non-ASCII bytes used to raise TypeError inside the signature check.
    assert AdminSessionManager().get_session("ünï.çødé-தமிழ்", get_settings()) is None


def test_a_tampered_cookie_payload_is_refused(admin_client: TestClient) -> None:
    _login(admin_client)
    cookie = admin_client.cookies.get("sm_owner_session")
    assert cookie is not None
    payload, signature = cookie.split(".", 1)
    admin_client.cookies.clear()
    admin_client.cookies.set("sm_owner_session", f"{payload}x.{signature}")
    assert admin_client.get("/api/v1/admin/audit-log").status_code == 401


def test_session_cookie_flags(monkeypatch: pytest.MonkeyPatch, admin_client: TestClient) -> None:
    ok = admin_client.post("/api/v1/admin/login", json={"email": OWNER, "password": PASSWORD})
    cookie = ok.headers["set-cookie"]
    assert "HttpOnly" in cookie and "SameSite=strict" in cookie and "Path=/" in cookie
    assert "Secure" not in cookie  # plain http on a developer machine

    monkeypatch.setenv("VERCEL", "1")
    get_settings.cache_clear()
    deployed = TestClient(create_app(), base_url="https://testserver")
    cookie = deployed.post(
        "/api/v1/admin/login", json={"email": OWNER, "password": PASSWORD}
    ).headers["set-cookie"]
    assert "Secure" in cookie and "HttpOnly" in cookie and "SameSite=strict" in cookie


@pytest.mark.parametrize(
    "bad_link",
    ["javascript:alert(1)", "data:text/html,<script>1</script>", "http://plain.example", "https://a b.example", "//evil.example"],
)
def test_public_links_must_be_https(admin_client: TestClient, bad_link: str) -> None:
    _login(admin_client)
    profile = admin_client.put("/api/v1/admin/profile", json={"githubUrl": bad_link}, headers=CSRF)
    assert profile.status_code == 422
    project = admin_client.post(
        "/api/v1/admin/projects",
        json={
            "id": "bad-link", "title": "Bad link", "org": "Test", "period": "2026",
            "category": "AI", "tagline": "Checks link validation.", "liveUrl": bad_link,
        },
        headers=CSRF,
    )
    assert project.status_code == 422
    assert all(p["id"] != "bad-link" for p in admin_client.get("/api/v1/portfolio/projects").json()["data"])


def test_lab_route_must_be_a_path_inside_the_site(admin_client: TestClient) -> None:
    _login(admin_client)
    base = {
        "id": "route-check", "title": "Route check", "org": "Test", "period": "2026",
        "category": "AI", "tagline": "Checks route validation.",
    }
    for bad in ("https://evil.example", "javascript:alert(1)", "labs/search", "/labs/<x>"):
        res = admin_client.post("/api/v1/admin/projects", json={**base, "labRoute": bad}, headers=CSRF)
        assert res.status_code == 422, bad
    good = admin_client.post("/api/v1/admin/projects", json={**base, "labRoute": "/labs/search"}, headers=CSRF)
    assert good.status_code == 201


def test_session_reply_says_where_edits_are_kept(admin_client: TestClient) -> None:
    before = admin_client.get("/api/v1/admin/session").json()["data"]
    assert before["authenticated"] is False and before["storage"] is None
    _login(admin_client)
    after = admin_client.get("/api/v1/admin/session").json()["data"]
    assert after["authenticated"] is True and after["storage"] == "file"


def test_a_disk_that_cannot_be_written_does_not_break_login_or_edits(
    admin_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    from app.core.store import PortfolioStore

    def refuse(self: PortfolioStore, target: Path, serialized: str) -> None:
        raise OSError("read-only file system")

    monkeypatch.setattr(PortfolioStore, "_atomic_write", refuse)
    login = admin_client.post("/api/v1/admin/login", json={"email": OWNER, "password": PASSWORD})
    assert login.status_code == 200
    assert login.json()["data"]["storage"] == "memory"

    edit = admin_client.put("/api/v1/admin/profile", json={"headline": "Kept in memory"}, headers=CSRF)
    assert edit.status_code == 200
    assert admin_client.get("/api/v1/portfolio/profile").json()["data"]["headline"] == "Kept in memory"


def test_lockout_follows_the_real_visitor_address_behind_a_proxy(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("ADMIN_PASSWORD", PASSWORD)
    monkeypatch.setenv("SESSION_SECRET", "unit-test-signing-key-32-bytes-ok!")
    monkeypatch.setenv("VERCEL", "1")
    get_settings.cache_clear()
    client = TestClient(create_app(), base_url="https://testserver")
    attacker = {"X-Real-IP": "203.0.113.50"}
    for _ in range(5):
        bad = client.post("/api/v1/admin/login", json={"email": OWNER, "password": "bad"}, headers=attacker)
        assert bad.status_code == 401
    locked = client.post("/api/v1/admin/login", json={"email": OWNER, "password": PASSWORD}, headers=attacker)
    assert locked.status_code == 429
    # The owner, on another address, is not locked out by the attacker's failures.
    owner = client.post(
        "/api/v1/admin/login", json={"email": OWNER, "password": PASSWORD}, headers={"X-Real-IP": "198.51.100.7"}
    )
    assert owner.status_code == 200


def test_logout_is_known_only_to_the_server_instance_that_handled_it(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Documents a real limit: there is no shared session store, so another instance
    cannot know about a logout. The cookie still expires on its own (SESSION_TTL_MINUTES)."""
    monkeypatch.setenv("ADMIN_PASSWORD", PASSWORD)
    monkeypatch.setenv("SESSION_SECRET", "unit-test-signing-key-32-bytes-ok!")
    get_settings.cache_clear()
    settings = get_settings()
    instance_a, instance_b = AdminSessionManager(), AdminSessionManager()
    cookie, _ = instance_a.create_session(OWNER, settings)
    instance_a.revoke_session(cookie, settings)
    assert instance_a.get_session(cookie, settings) is None
    assert instance_b.get_session(cookie, settings) is not None


def test_expired_session_is_refused(monkeypatch: pytest.MonkeyPatch) -> None:
    import time as _time

    monkeypatch.setenv("ADMIN_PASSWORD", PASSWORD)
    monkeypatch.setenv("SESSION_SECRET", "unit-test-signing-key-32-bytes-ok!")
    get_settings.cache_clear()
    settings = get_settings()
    manager = AdminSessionManager()
    cookie, session = manager.create_session(OWNER, settings)
    assert manager.get_session(cookie, settings) is not None
    monkeypatch.setattr(_time, "time", lambda: session.expires_at + 1)
    assert manager.get_session(cookie, settings) is None


def test_failed_login_table_is_bounded() -> None:
    manager = AdminSessionManager()
    manager._max_tracked_addresses = 50
    for i in range(500):
        manager.record_login_failure(f"203.0.113.{i}")
    assert len(manager._failed_logins) <= 50
