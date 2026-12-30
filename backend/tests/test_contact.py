"""Contact form: a message is emailed to the owner, or the caller is told it was not."""

from __future__ import annotations

from typing import Any, Dict, List

import pytest
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.features.contact import routes as contact_routes
from app.features.contact.notifier import (
    RESEND_EMAILS_URL,
    InquiryNotifier,
    TransportReply,
    build_email,
)
from app.features.contact.schemas import ContactInquiryRequest
from app.main import create_app

VALID: Dict[str, Any] = {
    "name": "Priya Nair",
    "email": "priya@example.com",
    "company": "Acme AI",
    "roleTrack": "AI Full-Stack Engineer",
    "message": "We would love to schedule a technical interview for our AI team.",
}


class FakeTransport:
    """Stands in for the HTTPS call to the email API and records what would be sent."""

    def __init__(self, status: int = 200, fail: bool = False) -> None:
        self.status = status
        self.fail = fail
        self.calls: List[Dict[str, Any]] = []

    async def __call__(
        self, url: str, headers: Dict[str, str], body: Dict[str, object]
    ) -> TransportReply:
        self.calls.append({"url": url, "headers": headers, "body": body})
        if self.fail:
            raise ConnectionError("network down")
        return TransportReply(status=self.status, text='{"id":"email_123"}')


def _client_with_delivery(
    monkeypatch: pytest.MonkeyPatch, transport: FakeTransport, **env: str
) -> TestClient:
    monkeypatch.setenv("RESEND_API_KEY", "re_test_key_not_real_0000")
    monkeypatch.setenv("CONTACT_TO_EMAIL", "owner@example.com")
    for key, value in env.items():
        monkeypatch.setenv(key, value)
    get_settings.cache_clear()
    monkeypatch.setattr(
        contact_routes, "get_notifier", lambda: InquiryNotifier(get_settings(), transport)
    )
    return TestClient(create_app())


def test_without_an_email_key_the_route_refuses_instead_of_pretending() -> None:
    client = TestClient(create_app())
    status = client.get("/api/v1/contact/status")
    assert status.json()["data"] == {"deliveryConfigured": False}

    res = client.post("/api/v1/contact/inquiry", json=VALID)
    assert res.status_code == 503
    body = res.json()
    assert body["ok"] is False
    assert body["error"]["code"] == "CONTACT_DELIVERY_NOT_CONFIGURED"


def test_delivers_one_email_to_the_owner_with_the_visitor_as_reply_to(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    transport = FakeTransport(status=200)
    client = _client_with_delivery(monkeypatch, transport)
    assert client.get("/api/v1/contact/status").json()["data"] == {"deliveryConfigured": True}

    res = client.post("/api/v1/contact/inquiry", json=VALID)
    assert res.status_code == 201
    data = res.json()["data"]
    assert data["delivered"] is True
    assert data["receiptId"].startswith("INQ-")
    assert "inbox" in data["message"]

    assert len(transport.calls) == 1
    call = transport.calls[0]
    assert call["url"] == RESEND_EMAILS_URL
    assert call["headers"]["Authorization"] == "Bearer re_test_key_not_real_0000"
    assert call["headers"]["Idempotency-Key"] == f"portfolio-inquiry/{data['receiptId']}"
    email = call["body"]
    assert email["to"] == ["owner@example.com"]
    assert email["reply_to"] == "priya@example.com"
    assert "Priya Nair" in email["text"]
    assert VALID["message"] in email["text"]
    assert "Acme AI" in email["text"]


def test_recipient_falls_back_to_the_owner_email(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("RESEND_API_KEY", "re_test_key_not_real_0000")
    monkeypatch.setenv("ADMIN_EMAIL", "Owner.Fallback@Example.com")
    get_settings.cache_clear()
    email = build_email(ContactInquiryRequest(**VALID), get_settings())
    assert email["to"] == ["owner.fallback@example.com"]


@pytest.mark.parametrize("status", [401, 403, 422, 429, 500])
def test_a_rejected_email_is_reported_as_not_delivered(
    monkeypatch: pytest.MonkeyPatch, status: int
) -> None:
    client = _client_with_delivery(monkeypatch, FakeTransport(status=status))
    res = client.post("/api/v1/contact/inquiry", json=VALID)
    assert res.status_code == 502
    assert res.json()["error"]["code"] == "CONTACT_DELIVERY_FAILED"


def test_a_network_failure_is_reported_as_not_delivered(monkeypatch: pytest.MonkeyPatch) -> None:
    client = _client_with_delivery(monkeypatch, FakeTransport(fail=True))
    res = client.post("/api/v1/contact/inquiry", json=VALID)
    assert res.status_code == 502
    assert res.json()["error"]["code"] == "CONTACT_DELIVERY_FAILED"


def test_a_bot_that_fills_the_hidden_field_sends_nothing(monkeypatch: pytest.MonkeyPatch) -> None:
    transport = FakeTransport()
    client = _client_with_delivery(monkeypatch, transport)
    res = client.post("/api/v1/contact/inquiry", json={**VALID, "website": "https://spam.example"})
    assert res.status_code == 201
    assert res.json()["data"]["delivered"] is False
    assert transport.calls == []


def test_inquiries_are_limited_per_address(monkeypatch: pytest.MonkeyPatch) -> None:
    transport = FakeTransport()
    client = _client_with_delivery(monkeypatch, transport, CONTACT_LIMIT_PER_10MIN="2")
    statuses = [client.post("/api/v1/contact/inquiry", json=VALID).status_code for _ in range(3)]
    assert statuses == [201, 201, 429]
    assert len(transport.calls) == 2
    blocked = client.post("/api/v1/contact/inquiry", json=VALID)
    assert blocked.json()["error"]["code"] == "CONTACT_RATE_LIMITED"
    assert int(blocked.headers["Retry-After"]) >= 1


@pytest.mark.parametrize(
    "change",
    [
        {"email": "not-an-email"},
        {"name": "P"},
        {"message": "too short"},
        {"roleTrack": "Chief Wizard"},
        {"isAdmin": True},
        {"message": "x" * 2001},
    ],
)
def test_invalid_inquiries_are_rejected_before_any_email(
    monkeypatch: pytest.MonkeyPatch, change: Dict[str, Any]
) -> None:
    transport = FakeTransport()
    client = _client_with_delivery(monkeypatch, transport)
    res = client.post("/api/v1/contact/inquiry", json={**VALID, **change})
    assert res.status_code == 422
    assert transport.calls == []


def test_the_log_never_holds_the_sender_or_the_message(
    monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    client = _client_with_delivery(monkeypatch, FakeTransport())
    with caplog.at_level("INFO"):
        client.post("/api/v1/contact/inquiry", json=VALID)
    logged = "\n".join(record.getMessage() for record in caplog.records)
    assert "contact_inquiry_delivered" in logged
    for private in ("priya@example.com", "Priya Nair", "technical interview", "re_test_key"):
        assert private not in logged
