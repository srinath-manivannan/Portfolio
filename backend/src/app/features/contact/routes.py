"""Contact intake route with audit-logged receipt (Rule 92)."""

from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from app.core.responses import success_response
from app.features.contact.schemas import ContactInquiryRequest

logger = logging.getLogger("portfolio.audit")
router = APIRouter(prefix="/contact", tags=["contact"])


@router.post("/inquiry")
async def submit_inquiry(request: Request, body: ContactInquiryRequest) -> JSONResponse:
    receipt_id = f"INQ-{uuid.uuid4().hex[:8].upper()}"
    timestamp = datetime.now(timezone.utc).isoformat()
    logger.info(
        "contact_inquiry_accepted receipt=%s roleTrack=%s company=%s ts=%s",
        receipt_id,
        body.roleTrack,
        body.company or "unspecified",
        timestamp,
    )
    return success_response(
        request,
        {
            "receiptId": receipt_id,
            "receivedAt": timestamp,
            "roleTrack": body.roleTrack,
            "status": "accepted",
            "message": (
                f"Thanks {body.name}! Your {body.roleTrack} inquiry has been logged "
                f"(ref {receipt_id}). You can also email srinathmpro2001@gmail.com directly."
            ),
        },
        status_code=201,
    )
