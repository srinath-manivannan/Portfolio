"""Strict contact inquiry schema."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class ContactInquiryRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=5, max_length=160, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    company: str = Field(default="", max_length=120)
    roleTrack: Literal[
        "AI Engineer / LLM Dev",
        "AI Full-Stack Engineer",
        "Forward Deployed Engineer (FDE)",
        "MERN / Backend Engineer",
        "Frontend Engineer",
        "Freelance / Advisory",
    ] = "AI Full-Stack Engineer"
    message: str = Field(..., min_length=10, max_length=2000)
    # Hidden form field that people never see or fill. Form-filling bots do, and are dropped.
    website: str = Field(default="", max_length=200)
