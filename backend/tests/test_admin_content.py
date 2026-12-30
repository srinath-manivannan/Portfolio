"""Owner edits beyond the profile: job entries, skills, backup and reset, and where they are kept."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Iterator

import pytest
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.core.store import PortfolioStore, reset_store_singleton
from app.features.admin.auth import session_manager
from app.main import create_app

OWNER = "srinathmpro2001@gmail.com"
PASSWORD = "test-owner-secret-99!"  # noqa: S105 - made-up value for these tests
CSRF = {"X-CSRF-Protection": "1"}

JOB = {
    "id": "acme-ai",
    "role": "AI Engineer",
    "company": "Acme Labs",
    "location": "Chennai, India",
    "period": "2027 – Present",
    "current": True,
    "summary": "Built retrieval and evaluation for a support assistant.",
    "bullets": ["Cut answer latency", "Added an evaluation set"],
    "stack": ["Python", "FastAPI"],
}


@pytest.fixture()
def owner(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    monkeypatch.setenv("ADMIN_EMAIL", OWNER)
    monkeypatch.setenv("ADMIN_PASSWORD", PASSWORD)
    monkeypatch.setenv("SESSION_SECRET", "unit-test-signing-key-32-bytes-ok!")
    monkeypatch.setenv("PORTFOLIO_STORE_PATH", str(tmp_path / "portfolio_store.json"))
    get_settings.cache_clear()
    reset_store_singleton()
    session_manager.reset_all()
    client = TestClient(create_app())
    login = client.post("/api/v1/admin/login", json={"email": OWNER, "password": PASSWORD})
    assert login.status_code == 200
    yield client
    get_settings.cache_clear()
    reset_store_singleton()
    session_manager.reset_all()


def public_roles(client: TestClient) -> list[str]:
    return [job["id"] for job in client.get("/api/v1/portfolio/experience").json()["data"]]


def test_a_new_job_entry_appears_on_the_public_site_first_in_the_list(owner: TestClient) -> None:
    created = owner.post("/api/v1/admin/experience", json=JOB, headers=CSRF)
    assert created.status_code == 201
    assert created.json()["data"]["role"] == "AI Engineer"
    assert public_roles(owner)[0] == "acme-ai"


def test_updating_a_job_entry_keeps_its_id_from_the_address(owner: TestClient) -> None:
    owner.post("/api/v1/admin/experience", json=JOB, headers=CSRF)
    changed = {**JOB, "id": "something-else", "role": "Senior AI Engineer"}
    updated = owner.put("/api/v1/admin/experience/acme-ai", json=changed, headers=CSRF)
    assert updated.status_code == 200
    assert updated.json()["data"]["id"] == "acme-ai"
    jobs = owner.get("/api/v1/portfolio/experience").json()["data"]
    assert [job["role"] for job in jobs if job["id"] == "acme-ai"] == ["Senior AI Engineer"]
    assert "something-else" not in public_roles(owner)


def test_deleting_a_job_entry_removes_it_and_a_second_delete_is_a_404(owner: TestClient) -> None:
    owner.post("/api/v1/admin/experience", json=JOB, headers=CSRF)
    assert owner.delete("/api/v1/admin/experience/acme-ai", headers=CSRF).status_code == 200
    assert "acme-ai" not in public_roles(owner)
    again = owner.delete("/api/v1/admin/experience/acme-ai", headers=CSRF)
    assert again.status_code == 404
    assert again.json()["error"]["code"] == "NOT_FOUND"


def test_deleting_an_unknown_project_is_a_404(owner: TestClient) -> None:
    missing = owner.delete("/api/v1/admin/projects/no-such-project", headers=CSRF)
    assert missing.status_code == 404
    assert missing.json()["error"]["message"] == "Project not found."


@pytest.mark.parametrize(
    "bad",
    [
        {**JOB, "id": "Has Spaces"},
        {**JOB, "summary": "x"},
        {**JOB, "bullets": [f"b{i}" for i in range(13)]},
        {**JOB, "isAdmin": True},
    ],
)
def test_a_malformed_job_entry_is_refused_and_nothing_is_saved(owner: TestClient, bad: dict) -> None:
    before = public_roles(owner)
    assert owner.post("/api/v1/admin/experience", json=bad, headers=CSRF).status_code == 422
    assert public_roles(owner) == before


def test_skills_are_replaced_as_a_whole(owner: TestClient) -> None:
    groups = [{"category": "AI", "roleTags": ["ai-engineer"], "skills": [{"name": "RAG", "level": "Production"}]}]
    saved = owner.put("/api/v1/admin/skills", json={"groups": groups}, headers=CSRF)
    assert saved.status_code == 200
    assert owner.get("/api/v1/portfolio/skills").json()["data"] == groups
    assert owner.put("/api/v1/admin/skills", json={"groups": []}, headers=CSRF).status_code == 422


def test_every_change_needs_the_csrf_header_and_a_session(owner: TestClient) -> None:
    for method, path, body in [
        ("post", "/api/v1/admin/experience", JOB),
        ("put", "/api/v1/admin/experience/acme-ai", JOB),
        ("delete", "/api/v1/admin/experience/acme-ai", None),
        ("put", "/api/v1/admin/skills", {"groups": []}),
        ("post", "/api/v1/admin/reset", None),
    ]:
        without_header = owner.request(method, path, json=body)
        assert without_header.status_code == 403, path
    owner.cookies.clear()
    assert owner.post("/api/v1/admin/experience", json=JOB, headers=CSRF).status_code == 401
    assert owner.get("/api/v1/admin/export").status_code == 401


def test_the_audit_log_records_who_changed_what_newest_first(owner: TestClient) -> None:
    owner.post("/api/v1/admin/experience", json=JOB, headers=CSRF)
    owner.delete("/api/v1/admin/experience/acme-ai", headers=CSRF)
    log = owner.get("/api/v1/admin/audit-log").json()["data"]
    assert [entry["action"] for entry in log[:2]] == ["experience.delete", "experience.create"]
    assert all(entry["actor"] == OWNER and entry["target"] == "acme-ai" for entry in log[:2])


def test_export_holds_everything_and_reset_brings_the_resume_data_back(owner: TestClient) -> None:
    original = owner.get("/api/v1/admin/export").json()["data"]
    assert {"profile", "projects", "experiences", "skills"} <= set(original)
    assert PASSWORD not in json.dumps(original)

    owner.post("/api/v1/admin/experience", json=JOB, headers=CSRF)
    owner.put("/api/v1/admin/profile", json={"headline": "Changed headline"}, headers=CSRF)
    assert owner.get("/api/v1/portfolio/profile").json()["data"]["headline"] == "Changed headline"

    assert owner.post("/api/v1/admin/reset", headers=CSRF).json()["data"] == {"status": "reset"}
    assert owner.get("/api/v1/portfolio/profile").json()["data"]["headline"] == original["profile"]["headline"]
    assert "acme-ai" not in public_roles(owner)
    assert owner.get("/api/v1/admin/audit-log").json()["data"][0]["action"] == "store.reset"


def test_edits_survive_a_server_restart_when_they_are_kept_in_a_file(owner: TestClient, tmp_path: Path) -> None:
    owner.post("/api/v1/admin/experience", json=JOB, headers=CSRF)
    assert (tmp_path / "portfolio_store.json").exists()
    reset_store_singleton()
    restarted = TestClient(create_app())
    assert "acme-ai" in public_roles(restarted)


def test_a_damaged_store_file_falls_back_to_the_resume_data(tmp_path: Path) -> None:
    path = tmp_path / "portfolio_store.json"
    for content in ("{ not json", json.dumps(["a", "list"]), json.dumps({"profile": {}})):
        path.write_text(content, encoding="utf-8")
        store = PortfolioStore(str(path))
        assert store.get_profile()["name"] == "Srinath Manivannan"
        assert len(store.get_projects()) > 0


def test_the_store_says_where_edits_are_kept(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    assert PortfolioStore(str(tmp_path / "data" / "store.json")).storage_mode == "file"

    # A place that cannot hold a folder: a path underneath an ordinary file.
    blocker = tmp_path / "a-file"
    blocker.write_text("x", encoding="utf-8")
    unwritable = str(blocker / "sub" / "store.json")
    assert PortfolioStore(unwritable).storage_mode == "temporary"

    monkeypatch.setattr("app.core.store._temp_store_path", lambda: blocker / "tmp" / "store.json")
    memory_only = PortfolioStore(unwritable)
    assert memory_only.storage_mode == "memory"
    memory_only.update_profile({"headline": "Kept in memory"}, OWNER)
    assert memory_only.get_profile()["headline"] == "Kept in memory"
    assert memory_only.storage_mode == "memory"


def test_the_audit_log_keeps_only_the_newest_200_entries(tmp_path: Path) -> None:
    store = PortfolioStore(str(tmp_path / "store.json"))
    for index in range(205):
        store.append_audit(OWNER, "test.action", f"target-{index}", "x" * 500)
    log = store.get_audit_log()
    assert len(log) == 200
    assert log[0]["target"] == "target-204"
    assert len(log[0]["detail"]) == 240


def test_login_with_a_stored_password_hash(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    salt = bytes.fromhex("00112233445566778899aabbccddeeff")
    digest = hashlib.scrypt(PASSWORD.encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=32).hex()
    monkeypatch.setenv("ADMIN_EMAIL", OWNER)
    monkeypatch.setenv("ADMIN_PASSWORD_HASH", f"{salt.hex()}:{digest}")
    monkeypatch.setenv("SESSION_SECRET", "unit-test-signing-key-32-bytes-ok!")
    monkeypatch.setenv("PORTFOLIO_STORE_PATH", str(tmp_path / "store.json"))
    get_settings.cache_clear()
    reset_store_singleton()
    session_manager.reset_all()
    client = TestClient(create_app())
    wrong = client.post("/api/v1/admin/login", json={"email": OWNER, "password": "not-the-password"})
    right = client.post("/api/v1/admin/login", json={"email": OWNER, "password": PASSWORD})
    assert (wrong.status_code, right.status_code) == (401, 200)
    get_settings.cache_clear()


@pytest.mark.parametrize("stored", ["no-colon-here", "zz-not-hex:abcdef", ":"])
def test_a_malformed_password_hash_never_lets_anyone_in(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, stored: str
) -> None:
    monkeypatch.setenv("ADMIN_EMAIL", OWNER)
    monkeypatch.setenv("ADMIN_PASSWORD_HASH", stored)
    monkeypatch.setenv("PORTFOLIO_STORE_PATH", str(tmp_path / "store.json"))
    get_settings.cache_clear()
    reset_store_singleton()
    session_manager.reset_all()
    client = TestClient(create_app())
    for guess in ("", PASSWORD, stored):
        reply = client.post("/api/v1/admin/login", json={"email": OWNER, "password": guess or "x"})
        assert reply.status_code == 401
    get_settings.cache_clear()
