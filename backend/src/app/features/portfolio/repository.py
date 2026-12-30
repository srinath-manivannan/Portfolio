"""Portfolio repository backed by atomic JSON PortfolioStore (Rule 23)."""

from __future__ import annotations

from typing import Any, Dict, List

from app.core.store import get_portfolio_store


class PortfolioRepository:
    """Read-only public repository reading live owner-managed records."""

    def get_profile(self) -> Dict[str, Any]:
        return get_portfolio_store().get_profile()

    def get_role_lenses(self) -> List[Dict[str, Any]]:
        return get_portfolio_store().get_role_lenses()

    def get_experiences(self) -> List[Dict[str, Any]]:
        return get_portfolio_store().get_experiences()

    def get_projects(self) -> List[Dict[str, Any]]:
        return get_portfolio_store().get_projects()

    def get_github_repos(self) -> List[Dict[str, Any]]:
        return get_portfolio_store().get_repos()

    def get_skill_groups(self) -> List[Dict[str, Any]]:
        return get_portfolio_store().get_skills()

    def get_security_pillars(self) -> List[Dict[str, Any]]:
        return get_portfolio_store().get_security_pillars()
