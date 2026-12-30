"""Security middleware: Request-ID logging, OWASP headers, rate limits & payload caps.

Implements Rules 29, 89, 91, 137, 166, 167, 170.
"""

from __future__ import annotations

import json
import logging
import re
import threading
import time
import uuid
from collections import defaultdict, deque
from typing import Deque, Dict

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.responses import Response

from app.core.config import Settings

logger = logging.getLogger("portfolio.api")

_SECRET_PATTERN = re.compile(
    r"(sk-[A-Za-z0-9_-]{12,}|AIza[0-9A-Za-z_-]{20,}|Bearer\s+[A-Za-z0-9._-]{16,})"
)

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
    """Remove accidental tokens/secrets from log strings (Rule 91/137)."""
    return _SECRET_PATTERN.sub("[REDACTED]", value)


class SlidingWindowRateLimiter:
    """Thread-safe in-memory per-IP sliding-window rate limiter (Rule 29)."""

    def __init__(self, limit_per_minute: int) -> None:
        self.limit = limit_per_minute
        self._window_seconds = 60.0
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def allow(self, key: str) -> tuple[bool, int]:
        now = time.monotonic()
        cutoff = now - self._window_seconds
        with self._lock:
            bucket = self._hits[key]
            while bucket and bucket[0] < cutoff:
                bucket.popleft()
            if len(bucket) >= self.limit:
                retry_after = max(1, int(self._window_seconds - (now - bucket[0])))
                return False, retry_after
            bucket.append(now)
            return True, 0

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


class SecurityAndTelemetryMiddleware(BaseHTTPMiddleware):
    """Applies request IDs, payload caps, rate limits, OWASP headers & scrubbed logs."""

    def __init__(self, app: object, settings: Settings, limiter: SlidingWindowRateLimiter) -> None:
        super().__init__(app)  # type: ignore[arg-type]
        self.settings = settings
        self.limiter = limiter

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        incoming_id = request.headers.get("X-Request-ID", "")
        request_id = incoming_id[:64] if incoming_id.isalnum() or "-" in incoming_id else ""
        if not request_id:
            request_id = uuid.uuid4().hex[:16]

        request.state.request_id = request_id
        request.state.started_at = time.perf_counter()

        # Payload size guard (Rule 29)
        content_length_raw = request.headers.get("content-length")
        if content_length_raw is not None:
            try:
                content_length = int(content_length_raw)
            except ValueError:
                content_length = 0
            if content_length > self.settings.max_request_bytes:
                return self._attach_headers(
                    JSONResponse(
                        status_code=413,
                        content={
                            "ok": False,
                            "error": {
                                "code": "PAYLOAD_TOO_LARGE",
                                "message": (
                                    f"Request body exceeds {self.settings.max_request_bytes} bytes."
                                ),
                            },
                            "meta": {
                                "requestId": request_id,
                                "latencyMs": round(
                                    (time.perf_counter() - request.state.started_at) * 1000, 2
                                ),
                                "engine": "fastapi-v2",
                            },
                        },
                    ),
                    request_id,
                )

        # Rate limit check (exempt health probes)
        if request.url.path not in ("/healthz", "/readyz") and request.method != "OPTIONS":
            client_ip = request.client.host if request.client else "unknown"
            allowed, retry_after = self.limiter.allow(client_ip)
            if not allowed:
                resp = JSONResponse(
                    status_code=429,
                    content={
                        "ok": False,
                        "error": {
                            "code": "RATE_LIMITED",
                            "message": "Too many requests. Please slow down.",
                        },
                        "meta": {
                            "requestId": request_id,
                            "latencyMs": round(
                                (time.perf_counter() - request.state.started_at) * 1000, 2
                            ),
                            "engine": "fastapi-v2",
                        },
                    },
                    headers={"Retry-After": str(retry_after)},
                )
                return self._attach_headers(resp, request_id)

        response = await call_next(request)
        elapsed_ms = round((time.perf_counter() - request.state.started_at) * 1000.0, 2)
        self._attach_headers(response, request_id)

        # Structured, secret-scrubbed log (Rule 91)
        log_record = {
            "requestId": request_id,
            "method": request.method,
            "path": scrub_text(request.url.path),
            "status": response.status_code,
            "latencyMs": elapsed_ms,
        }
        logger.info(json.dumps(log_record))
        return response

    @staticmethod
    def _attach_headers(response: Response, request_id: str) -> Response:
        response.headers["X-Request-ID"] = request_id
        for key, value in SECURITY_HEADERS.items():
            response.headers.setdefault(key, value)
        return response
