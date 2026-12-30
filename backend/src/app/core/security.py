"""Security middleware: request IDs, OWASP headers, rate limits, scrubbed logs.

The request body cap is FastAPI's own ``max_body_size`` (set in ``app.main``); it also covers
chunked requests that carry no Content-Length.
"""

from __future__ import annotations

import asyncio
import json
import logging
import re
import threading
import time
import uuid
from collections import OrderedDict, deque
from typing import Deque, Dict

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import ClientDisconnect
from starlette.responses import Response
from starlette.types import ASGIApp

from app.core.client_ip import get_client_ip
from app.core.config import Settings

logger = logging.getLogger("portfolio.api")

# A refused oversized body is still read and thrown away when it is at most this many times
# the cap, so the sender can finish writing and then read the 413. Without this, a proxy in
# front of the API sees the connection close mid-upload and reports HTTP 502 instead.
# Anything larger is not read at all: the reply is sent and the connection is closed.
DRAIN_FACTOR = 4
# The longest the server waits for a refused body to arrive before it replies anyway.
DRAIN_TIMEOUT_SECONDS = 2.0

_SECRET_PATTERN = re.compile(
    r"(sk-[A-Za-z0-9_-]{12,}|re_[A-Za-z0-9_]{12,}|AIza[0-9A-Za-z_-]{20,}|Bearer\s+[A-Za-z0-9._-]{16,})"
)
# A caller may supply its own request ID, but only one that is safe to echo into a response
# header and a log line. Anything else is replaced by a fresh ID.
_REQUEST_ID_PATTERN = re.compile(r"^[A-Za-z0-9._-]{1,64}$")

SECURITY_HEADERS: Dict[str, str] = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), geolocation=(), payment=(), microphone=(self)",
    "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
    "X-XSS-Protection": "0",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Content-Security-Policy": (
        "default-src 'self'; frame-ancestors 'none'; base-uri 'self'; object-src 'none'"
    ),
}


def scrub_text(value: str) -> str:
    """Remove accidental tokens/secrets from log strings."""
    return _SECRET_PATTERN.sub("[REDACTED]", value)


def resolve_request_id(incoming: str) -> str:
    """Keep a well-formed caller request ID, otherwise make a new one."""
    return incoming if _REQUEST_ID_PATTERN.fullmatch(incoming) else uuid.uuid4().hex[:16]


class SlidingWindowRateLimiter:
    """Thread-safe in-memory sliding-window limiter, one counter per key.

    The counters live in this process. Several server instances each keep their own, so the
    limit is per instance. The number of tracked keys is capped: when the cap is reached the
    keys that have been quiet the longest are forgotten, so memory cannot grow without bound.
    """

    def __init__(
        self, limit_per_window: int, window_seconds: float = 60.0, max_keys: int = 10_000
    ) -> None:
        self.limit = limit_per_window
        self.window_seconds = window_seconds
        self.max_keys = max_keys
        self._hits: OrderedDict[str, Deque[float]] = OrderedDict()
        self._lock = threading.Lock()

    def allow(self, key: str) -> tuple[bool, int]:
        """Count one request for ``key``. Returns (allowed, seconds to wait when refused)."""
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            bucket = self._hits.get(key)
            if bucket is None:
                if len(self._hits) >= self.max_keys:
                    self._make_room(cutoff)
                bucket = deque()
                self._hits[key] = bucket
            else:
                self._hits.move_to_end(key)
            while bucket and bucket[0] < cutoff:
                bucket.popleft()
            if len(bucket) >= self.limit:
                retry_after = max(1, int(self.window_seconds - (now - bucket[0])))
                return False, retry_after
            bucket.append(now)
            return True, 0

    def _make_room(self, cutoff: float) -> None:
        # First forget keys with no request inside the window, then the quietest ones.
        for stale in [k for k, hits in self._hits.items() if not hits or hits[-1] < cutoff]:
            del self._hits[stale]
        while len(self._hits) >= self.max_keys:
            self._hits.popitem(last=False)

    def tracked_keys(self) -> int:
        with self._lock:
            return len(self._hits)

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


class SecurityAndTelemetryMiddleware(BaseHTTPMiddleware):
    """Applies request IDs, payload caps, rate limits, OWASP headers & scrubbed logs."""

    def __init__(self, app: ASGIApp, settings: Settings, limiter: SlidingWindowRateLimiter) -> None:
        super().__init__(app)
        self.settings = settings
        self.limiter = limiter

    def _error(self, request: Request, status: int, code: str, message: str) -> JSONResponse:
        return JSONResponse(
            status_code=status,
            content={
                "ok": False,
                "error": {"code": code, "message": message, "details": None},
                "meta": {
                    "requestId": request.state.request_id,
                    "latencyMs": round((time.perf_counter() - request.state.started_at) * 1000, 2),
                    "engine": "fastapi-v2",
                },
            },
        )

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        request_id = resolve_request_id(request.headers.get("X-Request-ID", ""))
        request.state.request_id = request_id
        request.state.started_at = time.perf_counter()
        request.state.client_ip = get_client_ip(request, self.settings.trust_proxy_headers)

        # Payload cap, first line: a request that declares an oversized body is refused here
        # with the standard JSON error. Its body is never parsed or kept. FastAPI's
        # max_body_size is the second line and counts bytes of chunked bodies as they arrive.
        declared = request.headers.get("content-length", "")
        if declared.isdigit() and int(declared) > self.settings.max_request_bytes:
            refusal = self._error(
                request,
                413,
                "PAYLOAD_TOO_LARGE",
                f"Request body exceeds {self.settings.max_request_bytes} bytes.",
            )
            if not await self._discard_body(request, int(declared)):
                # The body was not read to its end, so this connection cannot be reused.
                refusal.headers["Connection"] = "close"
            return self._attach_headers(refusal, request_id)

        # Rate limit check (exempt health probes and CORS preflights)
        if request.url.path not in ("/healthz", "/readyz") and request.method != "OPTIONS":
            allowed, retry_after = self.limiter.allow(request.state.client_ip)
            if not allowed:
                resp = self._error(
                    request, 429, "RATE_LIMITED", "Too many requests. Please slow down."
                )
                resp.headers["Retry-After"] = str(retry_after)
                return self._attach_headers(resp, request_id)

        response = await call_next(request)
        elapsed_ms = round((time.perf_counter() - request.state.started_at) * 1000.0, 2)
        self._attach_headers(response, request_id)

        # Structured, secret-scrubbed log. The client address is not logged.
        log_record = {
            "requestId": request_id,
            "method": request.method,
            "path": scrub_text(request.url.path),
            "status": response.status_code,
            "latencyMs": elapsed_ms,
        }
        logger.info(json.dumps(log_record))
        return response

    async def _discard_body(self, request: Request, declared_bytes: int) -> bool:
        """Reads and throws away a refused body. Returns True when it was read to its end.

        Nothing is kept or parsed. A body declared larger than ``DRAIN_FACTOR`` times the cap
        is not read at all, and reading stops after ``DRAIN_TIMEOUT_SECONDS``, so a slow or
        huge upload cannot hold the server.
        """
        limit = self.settings.max_request_bytes * DRAIN_FACTOR
        if declared_bytes > limit:
            return False

        async def drain() -> bool:
            seen = 0
            async for chunk in request.stream():
                seen += len(chunk)
                if seen > limit:
                    return False
            return True

        try:
            return await asyncio.wait_for(drain(), timeout=DRAIN_TIMEOUT_SECONDS)
        except (asyncio.TimeoutError, ClientDisconnect):
            return False

    @staticmethod
    def _attach_headers(response: Response, request_id: str) -> Response:
        response.headers["X-Request-ID"] = request_id
        for key, value in SECURITY_HEADERS.items():
            response.headers.setdefault(key, value)
        return response
