"""Contact intake route. An inquiry is either emailed to the owner or honestly refused."""

from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from app.core.client_ip import get_client_ip
from app.core.config import get_settings
from app.core.responses import error_response, success_response
from app.core.security import SlidingWindowRateLimiter
from app.features.contact.notifier import InquiryNotifier
from app.features.contact.schemas import ContactInquiryRequest

logger = logging.getLogger("portfolio.audit")
router = APIRouter(prefix="/contact", tags=["contact"])

_WINDOW_SECONDS = 600.0
_inquiry_limiter: SlidingWindowRateLimiter | None = None


def get_inquiry_limiter() -> SlidingWindowRateLimiter:
    """A few inquiries per address every ten minutes; far below the general request limit."""
    global _inquiry_limiter
    limit = get_settings().contact_limit_per_10min
    if _inquiry_limiter is None or _inquiry_limiter.limit != limit:
        _inquiry_limiter = SlidingWindowRateLimiter(limit, window_seconds=_WINDOW_SECONDS)
    return _inquiry_limiter


def get_notifier() -> InquiryNotifier:
    return InquiryNotifier(get_settings())


@router.get("/status")
async def contact_status(request: Request) -> JSONResponse:
    """Lets the page know in advance whether this server can deliver a message."""
    return success_response(request, {"deliveryConfigured": get_settings().has_contact_delivery})


@router.post("/inquiry")
async def submit_inquiry(request: Request, body: ContactInquiryRequest) -> JSONResponse:
    settings = get_settings()
    receipt_id = f"INQ-{uuid.uuid4().hex[:8].upper()}"
    timestamp = datetime.now(timezone.utc).isoformat()

    if body.website.strip():
        # A bot filled the hidden field. Answer as if accepted and send nothing.
        logger.info("contact_inquiry_dropped_honeypot receipt=%s", receipt_id)
        return success_response(
            request,
            {"receiptId": receipt_id, "receivedAt": timestamp, "status": "accepted",
             "delivered": False, "message": "Thanks. Your message was received."},
            status_code=201,
        )

    if not settings.has_contact_delivery:
        return error_response(
            request,
            code="CONTACT_DELIVERY_NOT_CONFIGURED",
            message="This server cannot deliver messages. Please send your message by email.",
            status_code=503,
        )

    client_ip = getattr(request.state, "client_ip", None) or get_client_ip(
        request, settings.trust_proxy_headers
    )
    allowed, retry_after = get_inquiry_limiter().allow(client_ip)
    if not allowed:
        resp = error_response(
            request,
            code="CONTACT_RATE_LIMITED",
            message="Too many messages from this address. Please try again later or use email.",
            status_code=429,
        )
        resp.headers["Retry-After"] = str(retry_after)
        return resp

    result = await get_notifier().deliver(body, receipt_id)
    if not result.delivered:
        return error_response(
            request,
            code="CONTACT_DELIVERY_FAILED",
            message="The message could not be delivered. Please send it by email instead.",
            status_code=502,
        )

    # Audit line without the sender's name, email or message text.
    logger.info(
        "contact_inquiry_delivered receipt=%s roleTrack=%s ts=%s", receipt_id, body.roleTrack, timestamp
    )
    return success_response(
        request,
        {
            "receiptId": receipt_id,
            "receivedAt": timestamp,
            "roleTrack": body.roleTrack,
            "status": "delivered",
            "delivered": True,
            "message": (
                f"Thanks {body.name.strip()}. Your message is in Srinath's inbox (ref {receipt_id}). "
                "He replies to the email address you gave."
            ),
        },
        status_code=201,
    )
