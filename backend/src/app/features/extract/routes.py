"""Extract & classify route handlers."""

from __future__ import annotations

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from app.core.responses import success_response
from app.features.extract.repository import ExtractRepository
from app.features.extract.schemas import DocumentExtractRequest, TicketClassifyRequest
from app.features.extract.service import ExtractService

router = APIRouter(prefix="/extract", tags=["extract"])
_service = ExtractService(ExtractRepository())


@router.get("/samples")
async def get_samples(request: Request) -> JSONResponse:
    return success_response(request, _service.get_samples())


@router.post("/document")
async def extract_document(request: Request, body: DocumentExtractRequest) -> JSONResponse:
    return success_response(request, _service.extract_document(body), engine="structured-extractor")


@router.post("/classify-ticket")
async def classify_ticket(request: Request, body: TicketClassifyRequest) -> JSONResponse:
    return success_response(request, _service.classify_ticket(body), engine="two-tier-classifier")
