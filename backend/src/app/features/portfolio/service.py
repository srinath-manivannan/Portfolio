"""Portfolio business rules and service layer."""

from __future__ import annotations

from typing import Any, Dict, List

from app.core.config import Settings
from app.core.security import SECURITY_HEADERS
from app.features.portfolio.repository import PortfolioRepository


class PortfolioService:
    """Portfolio reads and facts about the running API."""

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
        """Facts about this running API, read from its own settings.

        Only what the process can know about itself. No verdicts ("compliant") and nothing
        about how the site is built or hosted; the Security page gets those from tests.
        """
        return {
            "apiVersion": "v1",
            "environment": self.settings.environment_name,
            "rateLimitRpm": self.settings.rate_limit_rpm,
            "maxRequestBytes": self.settings.max_request_bytes,
            "corsOriginCount": len(self.settings.cors_origins),
            "trustsProxyHeaders": self.settings.trust_proxy_headers,
            "sessionTtlMinutes": self.settings.session_ttl_minutes,
            "contactDelivery": self.settings.has_contact_delivery,
            "apiDocsEnabled": not self.settings.is_production,
            "activeHeaders": list(SECURITY_HEADERS.keys()),
            "llm": {
                "primary": "openai" if self.settings.has_openai else "none",
                "failover": "gemini" if self.settings.has_gemini else "none",
            },
        }
