"""A refused oversized body is read and thrown away within limits, never parsed or kept.

These tests call the app at the ASGI level, so they can see exactly how many body messages
the server asked for and what it sent back.
"""

from __future__ import annotations

import asyncio
import json
from typing import Any, Dict, List

import pytest

from app.core import security
from app.core.config import get_settings
from app.main import create_app

Message = Dict[str, Any]


def _scope(content_length: int) -> Dict[str, Any]:
    return {
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "method": "POST",
        "scheme": "http",
        "path": "/api/v1/search/query",
        "raw_path": b"/api/v1/search/query",
        "query_string": b"",
        "root_path": "",
        "headers": [
            (b"host", b"testserver"),
            (b"content-type", b"application/json"),
            (b"content-length", str(content_length).encode()),
        ],
        "client": ("203.0.113.9", 50000),
        "server": ("testserver", 80),
    }


class Upload:
    """A request body that arrives in chunks and counts how many the server asked for."""

    def __init__(self, total_bytes: int, chunk_bytes: int = 64_000, delay_seconds: float = 0.0) -> None:
        self.remaining = total_bytes
        self.chunk_bytes = chunk_bytes
        self.delay_seconds = delay_seconds
        self.bytes_read = 0

    async def receive(self) -> Message:
        if self.delay_seconds:
            await asyncio.sleep(self.delay_seconds)
        if self.remaining <= 0:
            # The body is finished. A real server would now wait for the client to hang up.
            await asyncio.sleep(3600)
        size = min(self.chunk_bytes, self.remaining)
        self.remaining -= size
        self.bytes_read += size
        return {"type": "http.request", "body": b"A" * size, "more_body": self.remaining > 0}


async def _call(content_length: int, upload: Upload) -> Dict[str, Any]:
    sent: List[Message] = []

    async def send(message: Message) -> None:
        sent.append(message)

    app = create_app()
    await asyncio.wait_for(app(_scope(content_length), upload.receive, send), timeout=10)
    start = next(m for m in sent if m["type"] == "http.response.start")
    body = b"".join(m.get("body", b"") for m in sent if m["type"] == "http.response.body")
    headers = {k.decode().lower(): v.decode() for k, v in start["headers"]}
    return {"status": start["status"], "headers": headers, "json": json.loads(body)}


def test_refused_body_within_the_limit_is_read_to_its_end() -> None:
    cap = get_settings().max_request_bytes
    size = cap + 2048
    upload = Upload(size)
    result = asyncio.run(_call(size, upload))

    assert result["status"] == 413
    assert result["json"]["error"]["code"] == "PAYLOAD_TOO_LARGE"
    # Every byte was taken off the wire, so the sender is not cut off in the middle.
    assert upload.bytes_read == size
    # The connection stays usable: nothing tells the client to close it.
    assert "connection" not in result["headers"]


def test_refusal_carries_the_security_headers_and_a_request_id() -> None:
    cap = get_settings().max_request_bytes
    size = cap + 1
    result = asyncio.run(_call(size, Upload(size)))
    assert result["status"] == 413
    assert result["headers"]["x-content-type-options"] == "nosniff"
    assert result["headers"]["x-request-id"]
    assert result["json"]["meta"]["requestId"] == result["headers"]["x-request-id"]


def test_refused_body_is_never_parsed_or_echoed() -> None:
    cap = get_settings().max_request_bytes
    size = cap + 4096
    result = asyncio.run(_call(size, Upload(size)))
    text = json.dumps(result["json"])
    assert "AAAA" not in text
    assert result["json"]["error"]["details"] is None


def test_a_body_declared_far_over_the_cap_is_not_read_at_all() -> None:
    cap = get_settings().max_request_bytes
    size = cap * security.DRAIN_FACTOR + 1
    upload = Upload(size)
    result = asyncio.run(_call(size, upload))

    assert result["status"] == 413
    assert upload.bytes_read == 0
    assert result["headers"]["connection"] == "close"


def test_a_body_exactly_at_the_drain_limit_is_still_read() -> None:
    cap = get_settings().max_request_bytes
    size = cap * security.DRAIN_FACTOR
    upload = Upload(size)
    result = asyncio.run(_call(size, upload))
    assert result["status"] == 413
    assert upload.bytes_read == size
    assert "connection" not in result["headers"]


def test_a_slow_upload_cannot_hold_the_server(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(security, "DRAIN_TIMEOUT_SECONDS", 0.2)
    cap = get_settings().max_request_bytes
    size = cap + 200_000
    # One small chunk every 0.15 s: the whole body would take minutes.
    upload = Upload(size, chunk_bytes=1000, delay_seconds=0.15)
    result = asyncio.run(_call(size, upload))

    assert result["status"] == 413
    assert upload.bytes_read < size
    assert result["headers"]["connection"] == "close"


def test_a_sender_that_lies_about_the_length_is_cut_off_at_the_limit() -> None:
    cap = get_settings().max_request_bytes
    limit = cap * security.DRAIN_FACTOR
    # Declares just over the cap but keeps sending far more than that.
    upload = Upload(limit * 3)
    result = asyncio.run(_call(cap + 1, upload))

    assert result["status"] == 413
    assert upload.bytes_read <= limit + upload.chunk_bytes
    assert result["headers"]["connection"] == "close"


def test_a_client_that_hangs_up_during_the_refusal_does_not_crash_the_server() -> None:
    cap = get_settings().max_request_bytes
    size = cap + 2048

    class HangUp(Upload):
        async def receive(self) -> Message:
            return {"type": "http.disconnect"}

    result = asyncio.run(_call(size, HangUp(size)))
    assert result["status"] == 413
    assert result["headers"]["connection"] == "close"


def test_a_body_under_the_cap_is_handled_as_usual() -> None:
    payload = json.dumps({"query": "20k kulla phone"}).encode()

    class Small(Upload):
        async def receive(self) -> Message:
            if self.bytes_read:
                await asyncio.sleep(3600)
            self.bytes_read = len(payload)
            return {"type": "http.request", "body": payload, "more_body": False}

    result = asyncio.run(_call(len(payload), Small(len(payload))))
    assert result["status"] == 200
    assert result["json"]["ok"] is True
