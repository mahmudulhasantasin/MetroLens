"""Proxy-aware rate limiting resistant to X-Forwarded-For spoofing."""

from __future__ import annotations

import ipaddress

from fastapi import Request
from slowapi import Limiter

from app.core.config import get_settings


def _is_valid_ip(candidate: str) -> bool:
    try:
        ipaddress.ip_address(candidate)
        return True
    except ValueError:
        return False


def get_trusted_client_ip(request: Request) -> str:
    """Resolve client IP safely.

    When TRUST_PROXY_HEADERS is False, ignore X-Forwarded-For completely and use
    the direct TCP peer address.

    When TRUST_PROXY_HEADERS is True (e.g. behind Render's single edge proxy),
    extract the rightmost proxy-appended hop (`-trusted_proxy_hops`) rather than
    the leftmost header value, preventing attackers from bypassing limits by
    prepending spoofed X-Forwarded-For addresses.
    """
    settings = get_settings()
    direct_ip = request.client.host if request.client else "127.0.0.1"
    if not settings.trust_proxy_headers:
        return direct_ip

    xff = request.headers.get("x-forwarded-for", "")
    if not xff:
        return direct_ip

    hops = [part.strip() for part in xff.split(",") if part.strip()]
    valid_hops = [h for h in hops if _is_valid_ip(h)]
    if not valid_hops:
        return direct_ip

    idx = max(0, len(valid_hops) - settings.trusted_proxy_hops)
    return valid_hops[idx]


limiter = Limiter(key_func=get_trusted_client_ip)
