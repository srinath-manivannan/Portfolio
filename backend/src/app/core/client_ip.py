"""Work out which address a request really came from.

The rate limit and the login lockout count requests per address. Behind a reverse proxy
(Vercel, nginx) the socket peer is the proxy, so every visitor would share one counter
unless the forwarded address is used. That header can be forged by anyone who reaches the
app directly, so it is trusted only when the deployment says a proxy sets it.
"""

from __future__ import annotations

import ipaddress

from fastapi import Request


def _valid_ip(value: str) -> str | None:
    candidate = value.strip()
    if not candidate:
        return None
    try:
        return str(ipaddress.ip_address(candidate))
    except ValueError:
        return None


def get_client_ip(request: Request, trust_proxy_headers: bool) -> str:
    """Return the caller's address as a normalised string, or "unknown".

    With ``trust_proxy_headers`` the address comes from ``X-Real-IP`` or, failing that, the
    last entry of ``X-Forwarded-For``. The last entry is the one the nearest proxy appended;
    earlier entries are whatever the client chose to send. Vercel overwrites both headers
    with the real client address.
    """
    if trust_proxy_headers:
        real_ip = _valid_ip(request.headers.get("x-real-ip", ""))
        if real_ip:
            return real_ip
        forwarded = request.headers.get("x-forwarded-for", "")
        if forwarded:
            last_hop = _valid_ip(forwarded.split(",")[-1])
            if last_hop:
                return last_hop
    if request.client and request.client.host:
        return _valid_ip(request.client.host) or request.client.host
    return "unknown"
