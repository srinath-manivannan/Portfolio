"""Pydantic schemas for RAG Q&A and failover simulation."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field


class RagAskRequest(BaseModel):
    """Strict inbound RAG request."""

    model_config = ConfigDict(extra="forbid")

    question: str = Field(..., min_length=2, max_length=500)
    topK: int = Field(default=3, ge=1, le=6)
    simulateOpenAiOutage: bool = False
