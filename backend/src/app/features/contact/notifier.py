"""Delivers a contact inquiry to the owner's inbox through the Resend email API.

Delivery is optional. With no API key the route answers 503 and the site gives the visitor
an email draft to send themselves. The site never says "delivered" unless Resend accepted
the message.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Awaitable, Callable, Dict, Optional

import httpx

from app.core.config import Settings
from app.features.contact.schemas import ContactInquiryRequest

logger = logging.getLogger("portfolio.contact")

RESEND_EMAILS_URL = "https://api.resend.com/emails"

# (url, headers, json body) -> (HTTP status, response text). Injected in tests.
Transport = Callable[[str, Dict[str, str], Dict[str, object]], Awaitable["TransportReply"]]


@dataclass(frozen=True)
class TransportReply:
    status: int
    text: str


@dataclass(frozen=True)
class DeliveryResult:
    delivered: bool
    # Short machine-readable reason when not delivered: "not_configured", "rejected", "unreachable".
    reason: Optional[str] = None


async def _httpx_transport(
    url: str, headers: Dict[str, str], body: Dict[str, object]
) -> TransportReply:
    async with httpx.AsyncClient(timeout=6.0) as client:
        resp = await client.post(url, headers=headers, json=body)
        return TransportReply(status=resp.status_code, text=resp.text[:300])


def build_email(inquiry: ContactInquiryRequest, settings: Settings) -> Dict[str, object]:
    """Plain-text email to the owner. Reply-To is the visitor, so "Reply" answers them."""
    company = inquiry.company.strip() or "not given"
    text = (
        f"New message from the portfolio contact form.\n\n"
        f"Name: {inquiry.name.strip()}\n"
        f"Email: {inquiry.email.strip()}\n"
        f"Company: {company}\n"
        f"Role track: {inquiry.roleTrack}\n\n"
        f"Message:\n{inquiry.message.strip()}\n"
    )
    return {
        "from": settings.contact_from_email,
        "to": [settings.contact_recipient],
        "reply_to": inquiry.email.strip(),
        "subject": f"Portfolio inquiry: {inquiry.roleTrack} ({inquiry.name.strip()[:60]})",
        "text": text,
    }


class InquiryNotifier:
    """Sends one inquiry. Never raises: the caller gets a DeliveryResult."""

    def __init__(self, settings: Settings, transport: Transport = _httpx_transport) -> None:
        self.settings = settings
        self.transport = transport

    async def deliver(self, inquiry: ContactInquiryRequest, receipt_id: str) -> DeliveryResult:
        if not self.settings.has_contact_delivery:
            return DeliveryResult(delivered=False, reason="not_configured")
        headers = {
            "Authorization": f"Bearer {self.settings.resend_api_key.strip()}",
            "Content-Type": "application/json",
            # Same receipt, same email: a retried request cannot send the message twice.
            "Idempotency-Key": f"portfolio-inquiry/{receipt_id}",
        }
        try:
            reply = await self.transport(RESEND_EMAILS_URL, headers, build_email(inquiry, self.settings))
        except Exception as exc:  # noqa: BLE001 - any network failure becomes a clean result
            logger.warning("contact_delivery_unreachable receipt=%s error=%s", receipt_id, type(exc).__name__)
            return DeliveryResult(delivered=False, reason="unreachable")
        if 200 <= reply.status < 300:
            return DeliveryResult(delivered=True)
        # The status is logged, the response body is not: it can quote the sender's address.
        logger.warning("contact_delivery_rejected receipt=%s status=%s", receipt_id, reply.status)
        return DeliveryResult(delivered=False, reason="rejected")
