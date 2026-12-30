"""Pydantic schemas for voice-to-voice turns."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class VoiceTurnRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    transcript: str = Field(..., min_length=1, max_length=600)
    language: Literal["auto", "en", "ta", "tanglish"] = "auto"
