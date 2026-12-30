"""Pydantic schemas for warehouse volumetric fit checking."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field


class FitCheckRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    skuName: str = Field(..., min_length=2, max_length=120)
    lengthCm: float = Field(..., gt=1, le=300)
    widthCm: float = Field(..., gt=1, le=300)
    heightCm: float = Field(..., gt=1, le=250)
    weightKg: float = Field(..., gt=0.1, le=500)
    quantity: int = Field(default=10, ge=1, le=500)
