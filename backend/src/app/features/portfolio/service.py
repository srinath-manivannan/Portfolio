"""Portfolio business rules and service layer (Rule 22)."""

from __future__ import annotations

from typing import Any, Dict, List

from app.core.config import Settings
from app.core.security import SECURITY_HEADERS
from app.features.portfolio.repository import PortfolioRepository


class PortfolioService:
    """Orchestrates portfolio reads and live security posture metadata."""

    def __init__(self, repo: PortfolioRepository, settings: Settings) -> None:
        self.repo = repo
        self.settings = settings

    def get_profile_bundle(self) -> Dict[str, Any]:
        return {
            **self.repo.get_profile(),
            "roleLenses": self.repo.get_role_lenses(),
            "providers": {
                "gemini": "live" if self.settings.has_gemini else "local-engine",
                "openai": "live" if self.settings.has_openai else "local-engine",
                "pinecone": "live" if self.settings.has_pinecone else "embedded-hybrid-vector",
            },
        }

    def get_experience(self) -> List[Dict[str, Any]]:
        return self.repo.get_experiences()

    def get_projects(self, category: str | None = None) -> List[Dict[str, Any]]:
        items = self.repo.get_projects()
        if not category or category.lower() == "all":
            return items
        return [item for item in items if category.lower() in item["category"].lower()]

    def get_repos(self, category: str | None = None) -> List[Dict[str, Any]]:
        repos = self.repo.get_github_repos()
        if not category or category.lower() == "all":
            return repos
        return [repo for repo in repos if category.lower() in repo["category"].lower()]

    def get_skills(self, role: str | None = None) -> List[Dict[str, Any]]:
        groups = self.repo.get_skill_groups()
        if not role or role == "all":
            return groups
        return [g for g in groups if role in g["roleTags"]]

    def get_snapshot(self) -> Dict[str, Any]:
        """Everything the first screen needs, in one reply instead of six."""
        return {
            "profile": self.get_profile_bundle(),
            "experiences": self.get_experience(),
            "projects": self.get_projects(),
            "repos": self.get_repos(),
            "skills": self.get_skills(),
            "posture": self.get_security_posture(),
        }

    def get_security_posture(self) -> Dict[str, Any]:
        return {
            "status": "compliant",
            "apiVersion": "v1",
            "environment": self.settings.env,
            "rateLimitRpm": self.settings.rate_limit_rpm,
            "maxRequestBytes": self.settings.max_request_bytes,
            "corsOriginCount": len(self.settings.cors_origins),
            "browserStorageAllowed": False,
            "containerBase": "gcr.io/distroless/*-debian12:nonroot (zero Alpine)",
            "activeHeaders": list(SECURITY_HEADERS.keys()),
            "pillars": self.repo.get_security_pillars(),
            "providerMode": {
                "vectorIndex": "pinecone" if self.settings.has_pinecone else "embedded-bm25-cosine",
                "primaryLlm": "openai" if self.settings.has_openai else "deterministic-engine",
                "failoverLlm": "gemini" if self.settings.has_gemini else "deterministic-engine",
            },
        }
