"""Voice turn route handler."""

from __future__ import annotations

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from app.core.responses import success_response
from app.features.voice.schemas import VoiceTurnRequest
from app.features.voice.service import build_voice_service

router = APIRouter(prefix="/voice", tags=["voice"])
_service = build_voice_service()


@router.post("/turn")
async def process_voice_turn(request: Request, body: VoiceTurnRequest) -> JSONResponse:
    return success_response(request, _service.process_turn(body), engine="voice-duplex-router")
