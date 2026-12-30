"""Schemas for Uddlo document extraction and Poorvika ticket classification."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class DocumentExtractRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    text: str = Field(..., min_length=10, max_length=6000)
    docType: Literal["auto", "rate_confirmation", "bill_of_lading", "invoice"] = "auto"


class TicketClassifyRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    text: str = Field(..., min_length=4, max_length=1500)
