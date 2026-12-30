"""Pydantic schemas for multilingual search (Rule 24)."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class SearchQueryRequest(BaseModel):
    """Strict inbound search request."""

    model_config = ConfigDict(extra="forbid")

    query: str = Field(..., min_length=1, max_length=240)
    scope: Literal["catalog", "portfolio", "all"] = "catalog"
    limit: int = Field(default=8, ge=1, le=24)
