"""RAG route handler."""

from __future__ import annotations

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from app.core.config import get_settings
from app.core.llm_adapters import LLMProviderGateway
from app.core.responses import success_response
from app.features.rag.repository import RagRepository
from app.features.rag.schemas import RagAskRequest
from app.features.rag.service import RagService

router = APIRouter(prefix="/rag", tags=["rag"])
_repo = RagRepository()


@router.post("/ask")
async def ask_rag(request: Request, body: RagAskRequest) -> JSONResponse:
    service = RagService(_repo, LLMProviderGateway(get_settings()))
    result = await service.ask(body)
    return success_response(request, result, engine=result["generationMode"])
