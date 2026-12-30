"""Strict Pydantic schemas for owner-only Admin CMS operations (Rule 24)."""

from __future__ import annotations

from typing import Annotated, List, Optional

from pydantic import AfterValidator, BaseModel, ConfigDict, Field


def _https_url(value: Optional[str]) -> Optional[str]:
    """Links shown on the public site must be plain https links.

    This keeps a `javascript:` or `data:` link out of the store even if the owner account is
    misused. An empty value means "no link".
    """
    if value is None or value == "":
        return value
    if not value.startswith("https://") or any(ch.isspace() or ord(ch) < 32 for ch in value):
        raise ValueError("must be an https:// link without spaces")
    return value


HttpsUrl = Annotated[Optional[str], AfterValidator(_https_url)]


class AdminLoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: str = Field(..., min_length=5, max_length=160)
    password: str = Field(..., min_length=1, max_length=256)


class ProfileUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    headline: Optional[str] = Field(default=None, min_length=2, max_length=120)
    tagline: Optional[str] = Field(default=None, min_length=2, max_length=200)
    location: Optional[str] = Field(default=None, min_length=2, max_length=120)
    availability: Optional[str] = Field(default=None, min_length=2, max_length=200)
    email: Optional[str] = Field(default=None, min_length=5, max_length=160)
    phone: Optional[str] = Field(default=None, min_length=6, max_length=40)
    githubUrl: HttpsUrl = Field(default=None, max_length=240)
    linkedinUrl: HttpsUrl = Field(default=None, max_length=240)
    uddloUrl: HttpsUrl = Field(default=None, max_length=240)
    summary: Optional[str] = Field(default=None, min_length=10, max_length=1000)


class ProjectUpsertRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(..., min_length=2, max_length=64, pattern=r"^[a-z0-9-]+$")
    title: str = Field(..., min_length=2, max_length=120)
    org: str = Field(..., min_length=2, max_length=120)
    period: str = Field(..., min_length=2, max_length=60)
    category: str = Field(..., min_length=2, max_length=60)
    tagline: str = Field(..., min_length=5, max_length=320)
    impact: List[str] = Field(default_factory=list, max_length=10)
    stack: List[str] = Field(default_factory=list, max_length=20)
    liveUrl: HttpsUrl = Field(default=None, max_length=240)
    githubUrl: HttpsUrl = Field(default=None, max_length=240)
    # A path inside this site, never a full URL.
    labRoute: str = Field(default="/systems", max_length=120, pattern=r"^/[A-Za-z0-9/_-]*$")


class ExperienceUpsertRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(..., min_length=2, max_length=64, pattern=r"^[a-z0-9-]+$")
    role: str = Field(..., min_length=2, max_length=120)
    company: str = Field(..., min_length=2, max_length=120)
    location: str = Field(..., min_length=2, max_length=120)
    period: str = Field(..., min_length=2, max_length=80)
    current: bool = False
    summary: str = Field(..., min_length=5, max_length=400)
    bullets: List[str] = Field(default_factory=list, max_length=12)
    stack: List[str] = Field(default_factory=list, max_length=20)


class SkillItemInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(..., min_length=1, max_length=80)
    level: str = Field(..., min_length=2, max_length=40)


class SkillGroupInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    category: str = Field(..., min_length=2, max_length=80)
    roleTags: List[str] = Field(default_factory=list, max_length=10)
    skills: List[SkillItemInput] = Field(default_factory=list, max_length=30)


class SkillsUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    groups: List[SkillGroupInput] = Field(..., min_length=1, max_length=12)
