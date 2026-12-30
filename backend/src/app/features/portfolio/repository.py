"""Portfolio repository (data access boundary, Rule 23)."""

from __future__ import annotations

from typing import Any, Dict, List

from app.data.experience_data import EXPERIENCES, SKILL_GROUPS
from app.data.profile_data import PROFILE_DATA, ROLE_LENSES, SECURITY_PILLARS
from app.data.projects_data import GITHUB_REPOS, PROJECTS


class PortfolioRepository:
    """Read-only repository returning curated portfolio records."""

    def get_profile(self) -> Dict[str, Any]:
        return PROFILE_DATA

    def get_role_lenses(self) -> List[Dict[str, Any]]:
        return ROLE_LENSES

    def get_experiences(self) -> List[Dict[str, Any]]:
        return EXPERIENCES

    def get_projects(self) -> List[Dict[str, Any]]:
        return PROJECTS

    def get_github_repos(self) -> List[Dict[str, Any]]:
        return GITHUB_REPOS

    def get_skill_groups(self) -> List[Dict[str, Any]]:
        return SKILL_GROUPS

    def get_security_pillars(self) -> List[Dict[str, Any]]:
        return SECURITY_PILLARS
