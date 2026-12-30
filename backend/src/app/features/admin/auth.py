"""Owner-only stateless HMAC-signed session manager & security guards (Rules 27, 28, 89, 112, 209).

Uses self-contained HMAC-SHA256 signed HttpOnly cookies so sessions stay valid across
Vercel Serverless cold starts and multiple instances while still honoring explicit logout.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import threading
import time
from collections import OrderedDict, deque
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Deque, Optional, Set, Tuple

from fastapi import HTTPException, Request

from app.core.config import Settings, get_settings

SESSION_COOKIE_NAME = "sm_owner_session"
CSRF_HEADER_NAME = "X-CSRF-Protection"


def constant_time_equal(left: str, right: str) -> bool:
    """Compare two strings without leaking where they differ.

    ``hmac.compare_digest`` refuses str values that hold non-ASCII characters, so a password
    or cookie with one would crash the request. Comparing the UTF-8 bytes accepts any text.
    """
    return hmac.compare_digest(left.encode("utf-8"), right.encode("utf-8"))


@dataclass(frozen=True)
class OwnerSession:
    """Verified owner session record decoded from signed HttpOnly cookie."""

    session_id: str
    email: str
    expires_at: float
    expires_iso: str


class AdminSessionManager:
    """Stateless HMAC-SHA256 signed sessions + failed-login lockout (Fail2Ban style)."""

    def __init__(self) -> None:
        self._revoked_sids: Set[str] = set()
        # Failed logins per address. Bounded, so a flood of addresses cannot grow it forever.
        self._failed_logins: OrderedDict[str, Deque[float]] = OrderedDict()
        self._lock = threading.Lock()
        self._max_failures = 5
        self._lockout_window_sec = 300.0
        self._max_tracked_addresses = 5_000

    def _sign_payload(self, payload_b64: str, secret: str) -> str:
        return hmac.new(
            secret.encode("utf-8"),
            payload_b64.encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()

    def _decode_cookie(self, cookie_value: str, secret: str) -> Optional[OwnerSession]:
        if "." not in cookie_value:
            return None
        payload_b64, provided_sig = cookie_value.split(".", 1)
        expected_sig = self._sign_payload(payload_b64, secret)
        if not constant_time_equal(provided_sig, expected_sig):
            return None
        try:
            padded = payload_b64 + "=" * (-len(payload_b64) % 4)
            raw = base64.urlsafe_b64decode(padded.encode("ascii"))
            data = json.loads(raw.decode("utf-8"))
            sid = str(data["sid"])
            email = str(data["email"])
            exp = float(data["exp"])
            exp_iso = str(data["expIso"])
        except (ValueError, KeyError, TypeError, UnicodeDecodeError):
            return None
        if exp <= time.time():
            return None
        return OwnerSession(session_id=sid, email=email, expires_at=exp, expires_iso=exp_iso)

    def verify_password(self, provided_password: str, settings: Settings) -> bool:
        """Verify against scrypt hash or constant-time env password (Rule 143)."""
        if settings.admin_password_hash.strip():
            raw = settings.admin_password_hash.strip()
            if ":" not in raw:
                return False
            salt_hex, expected_hex = raw.split(":", 1)
            try:
                salt = bytes.fromhex(salt_hex)
            except ValueError:
                return False
            derived = hashlib.scrypt(
                provided_password.encode("utf-8"),
                salt=salt,
                n=16384,
                r=8,
                p=1,
                dklen=32,
            ).hex()
            return constant_time_equal(derived, expected_hex.strip().lower())
        if settings.admin_password.strip():
            return constant_time_equal(provided_password, settings.admin_password.strip())
        return False

    def is_locked_out(self, client_ip: str) -> Tuple[bool, int]:
        now = time.monotonic()
        cutoff = now - self._lockout_window_sec
        with self._lock:
            attempts = self._failed_logins.get(client_ip)
            if attempts is None:
                return False, 0
            while attempts and attempts[0] < cutoff:
                attempts.popleft()
            if not attempts:
                del self._failed_logins[client_ip]
                return False, 0
            if len(attempts) >= self._max_failures:
                retry_after = max(1, int(self._lockout_window_sec - (now - attempts[0])))
                return True, retry_after
            return False, 0

    def record_login_failure(self, client_ip: str) -> None:
        with self._lock:
            attempts = self._failed_logins.get(client_ip)
            if attempts is None:
                while len(self._failed_logins) >= self._max_tracked_addresses:
                    self._failed_logins.popitem(last=False)
                attempts = deque()
                self._failed_logins[client_ip] = attempts
            else:
                self._failed_logins.move_to_end(client_ip)
            attempts.append(time.monotonic())

    def clear_login_failures(self, client_ip: str) -> None:
        with self._lock:
            self._failed_logins.pop(client_ip, None)

    def create_session(self, email: str, settings: Settings) -> Tuple[str, OwnerSession]:
        session_id = secrets.token_urlsafe(24)
        ttl_seconds = settings.session_ttl_minutes * 60
        expires_at = time.time() + ttl_seconds
        expires_iso = (datetime.now(timezone.utc) + timedelta(seconds=ttl_seconds)).isoformat()
        payload = json.dumps(
            {"sid": session_id, "email": email, "exp": expires_at, "expIso": expires_iso},
            separators=(",", ":"),
        ).encode("utf-8")
        payload_b64 = base64.urlsafe_b64encode(payload).rstrip(b"=").decode("ascii")
        sig = self._sign_payload(payload_b64, settings.effective_session_secret)
        sess = OwnerSession(
            session_id=session_id,
            email=email,
            expires_at=expires_at,
            expires_iso=expires_iso,
        )
        return f"{payload_b64}.{sig}", sess

    def get_session(self, cookie_value: Optional[str], settings: Settings) -> Optional[OwnerSession]:
        if not cookie_value:
            return None
        sess = self._decode_cookie(cookie_value, settings.effective_session_secret)
        if not sess:
            return None
        with self._lock:
            if sess.session_id in self._revoked_sids:
                return None
        return sess

    def revoke_session(self, cookie_value: Optional[str], settings: Settings) -> None:
        if not cookie_value:
            return
        sess = self._decode_cookie(cookie_value, settings.effective_session_secret)
        if not sess:
            return
        with self._lock:
            self._revoked_sids.add(sess.session_id)

    def reset_all(self) -> None:
        with self._lock:
            self._revoked_sids.clear()
            self._failed_logins.clear()


session_manager = AdminSessionManager()


def require_owner_session(request: Request) -> OwnerSession:
    """FastAPI dependency enforcing authenticated owner session (Rule 27–28)."""
    settings = get_settings()
    cookie_value = request.cookies.get(SESSION_COOKIE_NAME)
    sess = session_manager.get_session(cookie_value, settings)
    if not sess:
        raise HTTPException(status_code=401, detail="Owner authentication required.")
    return sess


def require_csrf_header(request: Request) -> None:
    """FastAPI dependency enforcing custom CSRF header on state-changing routes (Rule 89)."""
    if request.headers.get(CSRF_HEADER_NAME) != "1":
        raise HTTPException(status_code=403, detail="Missing CSRF protection header.")
