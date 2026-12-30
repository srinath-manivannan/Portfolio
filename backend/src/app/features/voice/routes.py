"""Voice HTTP turn & WebSocket duplex route handlers."""

from __future__ import annotations

import json

from fastapi import APIRouter, Request, WebSocket, WebSocketDisconnect
from fastapi.responses import JSONResponse

from app.core.responses import success_response
from app.features.voice.schemas import VoiceTurnRequest
from app.features.voice.service import build_voice_service

router = APIRouter(prefix="/voice", tags=["voice"])
_service = build_voice_service()


@router.post("/turn")
async def process_voice_turn(request: Request, body: VoiceTurnRequest) -> JSONResponse:
    return success_response(request, _service.process_turn(body), engine="voice-duplex-router")


@router.websocket("/ws")
async def voice_websocket(websocket: WebSocket) -> None:
    """Bidirectional WebSocket channel compatible with Gemini Live upgrades."""
    await websocket.accept()
    try:
        while True:
            raw = await websocket.receive_text()
            data = json.loads(raw)
            msg_type = data.get("type", "turn")
            if msg_type == "barge_in":
                await websocket.send_json({"type": "interrupted", "ackMs": 12})
                continue
            transcript = str(data.get("transcript", "")).strip()
            language = str(data.get("language", "auto"))
            if not transcript:
                await websocket.send_json({"type": "error", "message": "Empty transcript"})
                continue
            req = VoiceTurnRequest(
                transcript=transcript[:600],
                language=language if language in ("auto", "en", "ta", "tanglish") else "auto",
            )
            result = _service.process_turn(req)
            await websocket.send_json({"type": "assistant_turn", "data": result})
    except WebSocketDisconnect:
        return
    except Exception:  # noqa: BLE001 - safe WebSocket close
        await websocket.close(code=1003)
