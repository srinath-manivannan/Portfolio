"""Thread-safe atomic JSON store powering live owner-only portfolio CMS edits.

Eliminates Supabase dependency while persisting profile, projects, experiences,
skills, and audit trail safely to disk (Rule 92).
"""

from __future__ import annotations

import copy
import json
import logging
import os
import tempfile
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Literal, Optional

from app.core.config import get_settings
from app.data.experience_data import EXPERIENCES, SKILL_GROUPS
from app.data.profile_data import PROFILE_DATA, ROLE_LENSES, SECURITY_PILLARS
from app.data.projects_data import GITHUB_REPOS, PROJECTS

logger = logging.getLogger("portfolio.store")

# Where the owner's edits currently live.
#   file      - the configured path; survives a restart of this server
#   temporary - the system temp folder; lost when the server instance is replaced
#               (this is what happens on Vercel, whose code folder is read-only)
#   memory    - nowhere on disk; lost when this process stops
StorageMode = Literal["file", "temporary", "memory"]


def _temp_store_path() -> Path:
    return Path(tempfile.gettempdir()) / "portfolio_data_store" / "portfolio_store.json"


def _seed_payload() -> Dict[str, Any]:
    return {
        "profile": copy.deepcopy(PROFILE_DATA),
        "roleLenses": copy.deepcopy(ROLE_LENSES),
        "experiences": copy.deepcopy(EXPERIENCES),
        "projects": copy.deepcopy(PROJECTS),
        "repos": copy.deepcopy(GITHUB_REPOS),
        "skills": copy.deepcopy(SKILL_GROUPS),
        "securityPillars": copy.deepcopy(SECURITY_PILLARS),
        "auditLog": [],
    }


class PortfolioStore:
    """Thread-safe atomic JSON document store with automatic default seeding."""

    def __init__(self, path: str) -> None:
        self._configured_path = Path(path)
        self._lock = threading.RLock()
        # Known only after the first write (or a probe); None means "not found out yet".
        self._storage_mode: Optional[StorageMode] = None
        self._data: Dict[str, Any] = self._load_or_seed()

    def _targets(self) -> List[tuple[Path, StorageMode]]:
        """Places to keep the store, best first."""
        return [(self._configured_path, "file"), (_temp_store_path(), "temporary")]

    @property
    def storage_mode(self) -> StorageMode:
        """Where edits are kept right now (see StorageMode)."""
        with self._lock:
            if self._storage_mode is None:
                self._storage_mode = self._probe_storage_mode()
            return self._storage_mode

    def _probe_storage_mode(self) -> StorageMode:
        """Find the first place that accepts a file, without writing the store itself."""
        for target, mode in self._targets():
            try:
                target.parent.mkdir(parents=True, exist_ok=True)
                fd, probe = tempfile.mkstemp(dir=str(target.parent), suffix=".probe")
                os.close(fd)
                os.unlink(probe)
            except OSError:
                continue
            return mode
        return "memory"

    def _load_or_seed(self) -> Dict[str, Any]:
        for candidate, _mode in self._targets():
            if candidate.exists():
                try:
                    loaded = json.loads(candidate.read_text(encoding="utf-8"))
                    if isinstance(loaded, dict) and "profile" in loaded and "projects" in loaded:
                        return loaded
                except (OSError, json.JSONDecodeError):
                    pass
        return _seed_payload()

    def _persist(self) -> None:
        """Write the store to disk. A disk that cannot be written never fails the request:
        the data stays in memory and ``storage_mode`` says so."""
        serialized = json.dumps(self._data, indent=2, ensure_ascii=False)
        for target, mode in self._targets():
            try:
                self._atomic_write(target, serialized)
            except OSError:
                continue
            self._storage_mode = mode
            return
        if self._storage_mode != "memory":
            logger.warning("portfolio_store_not_writable: edits are kept in memory only")
        self._storage_mode = "memory"

    def _atomic_write(self, target: Path, serialized: str) -> None:
        target.parent.mkdir(parents=True, exist_ok=True)
        fd, tmp_name = tempfile.mkstemp(dir=str(target.parent), suffix=".tmp")
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as tmp_file:
                tmp_file.write(serialized)
            os.replace(tmp_name, target)
        except Exception:
            if os.path.exists(tmp_name):
                os.unlink(tmp_name)
            raise

    def append_audit(self, actor: str, action: str, target: str, detail: str = "") -> None:
        with self._lock:
            entry = {
                "id": uuid.uuid4().hex[:10],
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "actor": actor,
                "action": action,
                "target": target,
                "detail": detail[:240],
            }
            audit: List[Dict[str, Any]] = self._data.setdefault("auditLog", [])
            audit.insert(0, entry)
            self._data["auditLog"] = audit[:200]
            self._persist()

    def get_profile(self) -> Dict[str, Any]:
        with self._lock:
            return copy.deepcopy(self._data["profile"])

    def get_role_lenses(self) -> List[Dict[str, Any]]:
        with self._lock:
            return copy.deepcopy(self._data["roleLenses"])

    def get_experiences(self) -> List[Dict[str, Any]]:
        with self._lock:
            return copy.deepcopy(self._data["experiences"])

    def get_projects(self) -> List[Dict[str, Any]]:
        with self._lock:
            return copy.deepcopy(self._data["projects"])

    def get_repos(self) -> List[Dict[str, Any]]:
        with self._lock:
            return copy.deepcopy(self._data["repos"])

    def get_skills(self) -> List[Dict[str, Any]]:
        with self._lock:
            return copy.deepcopy(self._data["skills"])

    def get_security_pillars(self) -> List[Dict[str, Any]]:
        with self._lock:
            return copy.deepcopy(self._data["securityPillars"])

    def get_audit_log(self) -> List[Dict[str, Any]]:
        with self._lock:
            return copy.deepcopy(self._data.get("auditLog", []))

    def export_all(self) -> Dict[str, Any]:
        with self._lock:
            return copy.deepcopy(self._data)

    def update_profile(self, updates: Dict[str, Any], actor: str) -> Dict[str, Any]:
        with self._lock:
            for key, value in updates.items():
                if value is not None:
                    self._data["profile"][key] = value
            self.append_audit(actor, "profile.update", "profile", ", ".join(updates.keys()))
            return copy.deepcopy(self._data["profile"])

    def upsert_project(self, project: Dict[str, Any], actor: str) -> Dict[str, Any]:
        with self._lock:
            items: List[Dict[str, Any]] = self._data["projects"]
            idx = next((i for i, p in enumerate(items) if p["id"] == project["id"]), None)
            if idx is not None:
                existing_arch = items[idx].get("architecture")
                merged = {**items[idx], **project}
                if not project.get("architecture") and existing_arch:
                    merged["architecture"] = existing_arch
                items[idx] = merged
                action = "project.update"
                saved = merged
            else:
                if not project.get("architecture"):
                    project["architecture"] = {
                        "nodes": [
                            {"id": "client", "label": "Frontend", "sub": "React / TS", "col": 0, "row": 0},
                            {"id": "api", "label": "Backend API", "sub": "FastAPI / Node", "col": 1, "row": 0},
                            {"id": "data", "label": "Data / AI", "sub": "Core Engine", "col": 2, "row": 0},
                        ],
                        "edges": [
                            {"from": "client", "to": "api"},
                            {"from": "api", "to": "data"},
                        ],
                    }
                items.insert(0, project)
                action = "project.create"
                saved = project
            self.append_audit(actor, action, saved["id"], saved.get("title", ""))
            return copy.deepcopy(saved)

    def delete_project(self, project_id: str, actor: str) -> bool:
        with self._lock:
            items: List[Dict[str, Any]] = self._data["projects"]
            remaining = [p for p in items if p["id"] != project_id]
            if len(remaining) == len(items):
                return False
            self._data["projects"] = remaining
            self.append_audit(actor, "project.delete", project_id, "Removed project")
            return True

    def upsert_experience(self, exp: Dict[str, Any], actor: str) -> Dict[str, Any]:
        with self._lock:
            items: List[Dict[str, Any]] = self._data["experiences"]
            idx = next((i for i, e in enumerate(items) if e["id"] == exp["id"]), None)
            if idx is not None:
                items[idx] = {**items[idx], **exp}
                action = "experience.update"
                saved = items[idx]
            else:
                items.insert(0, exp)
                action = "experience.create"
                saved = exp
            self.append_audit(actor, action, saved["id"], saved.get("role", ""))
            return copy.deepcopy(saved)

    def delete_experience(self, exp_id: str, actor: str) -> bool:
        with self._lock:
            items: List[Dict[str, Any]] = self._data["experiences"]
            remaining = [e for e in items if e["id"] != exp_id]
            if len(remaining) == len(items):
                return False
            self._data["experiences"] = remaining
            self.append_audit(actor, "experience.delete", exp_id, "Removed experience")
            return True

    def update_skills(self, groups: List[Dict[str, Any]], actor: str) -> List[Dict[str, Any]]:
        with self._lock:
            self._data["skills"] = copy.deepcopy(groups)
            self.append_audit(actor, "skills.update", "skills", f"{len(groups)} groups updated")
            return copy.deepcopy(self._data["skills"])

    def reset_defaults(self, actor: str) -> Dict[str, Any]:
        with self._lock:
            self._data = _seed_payload()
            self.append_audit(actor, "store.reset", "all", "Restored seeded resume defaults")
            return copy.deepcopy(self._data)


_STORE_LOCK = threading.Lock()
_STORE_INSTANCE: Optional[PortfolioStore] = None
_STORE_PATH: Optional[str] = None


def get_portfolio_store() -> PortfolioStore:
    """Return singleton PortfolioStore synced to current settings.store_path."""
    global _STORE_INSTANCE, _STORE_PATH
    target_path = get_settings().store_path
    with _STORE_LOCK:
        if _STORE_INSTANCE is None or _STORE_PATH != target_path:
            _STORE_INSTANCE = PortfolioStore(target_path)
            _STORE_PATH = target_path
        return _STORE_INSTANCE


def reset_store_singleton() -> None:
    """Helper used in tests when rotating PORTFOLIO_STORE_PATH."""
    global _STORE_INSTANCE, _STORE_PATH
    with _STORE_LOCK:
        _STORE_INSTANCE = None
        _STORE_PATH = None
