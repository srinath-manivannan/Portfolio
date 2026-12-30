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
