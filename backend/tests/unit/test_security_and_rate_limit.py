"""Regression tests for JWT issuer/signature/expiry enforcement and anti-spoofing rate limit keys."""

from __future__ import annotations

import time
import uuid
from types import SimpleNamespace

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from starlette.requests import Request

from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.core.rate_limit import get_rate_limit_key, get_trusted_client_ip
from app.core.security import decode_supabase_jwt


def _make_hs_token(secret: str, *, iss: str | None, exp_offset: int = 300, aud: str = "authenticated") -> str:
    now = int(time.time())
    payload: dict = {"sub": str(uuid.uuid4()), "aud": aud, "exp": now + exp_offset}
    if iss is not None:
        payload["iss"] = iss
    return jwt.encode(payload, secret, algorithm="HS256")


def test_jwt_accepts_valid_hs256_token() -> None:
    secret = "super-secret-test-key-at-least-32-bytes"
    settings = Settings(
        supabase_url="https://demo.supabase.co",
        supabase_jwt_secret=secret,
        supabase_jwt_algorithm="HS256",
    )
    tok = _make_hs_token(secret, iss="https://demo.supabase.co/auth/v1")
    decoded = decode_supabase_jwt(tok, settings)
    assert decoded["iss"] == "https://demo.supabase.co/auth/v1"


def test_jwt_rejects_wrong_issuer() -> None:
    secret = "super-secret-test-key-at-least-32-bytes"
    settings = Settings(
        supabase_url="https://demo.supabase.co",
        supabase_jwt_secret=secret,
        supabase_jwt_algorithm="HS256",
    )
    tok = _make_hs_token(secret, iss="https://evil.example.com/auth/v1")
    with pytest.raises(AppError) as exc:
        decode_supabase_jwt(tok, settings)
    assert exc.value.status_code == 401
    assert exc.value.code == "INVALID_TOKEN"


def test_jwt_rejects_expired_token() -> None:
    secret = "super-secret-test-key-at-least-32-bytes"
    settings = Settings(
        supabase_url="https://demo.supabase.co",
        supabase_jwt_secret=secret,
        supabase_jwt_algorithm="HS256",
    )
    tok = _make_hs_token(secret, iss="https://demo.supabase.co/auth/v1", exp_offset=-60)
    with pytest.raises(AppError) as exc:
        decode_supabase_jwt(tok, settings)
    assert exc.value.status_code == 401
    assert exc.value.code == "TOKEN_EXPIRED"


def test_jwt_rejects_invalid_signature() -> None:
    settings = Settings(
        supabase_url="https://demo.supabase.co",
        supabase_jwt_secret="expected-secret-key-at-least-32-bytes",
        supabase_jwt_algorithm="HS256",
    )
    tok = _make_hs_token("attacker-secret-key-at-least-32-bytes", iss="https://demo.supabase.co/auth/v1")
    with pytest.raises(AppError) as exc:
        decode_supabase_jwt(tok, settings)
    assert exc.value.status_code == 401
    assert exc.value.code == "INVALID_TOKEN"


def test_jwt_fails_closed_when_issuer_config_incomplete() -> None:
    secret = "super-secret-test-key-at-least-32-bytes"
    settings = Settings(supabase_url="", supabase_jwks_url="", supabase_jwt_issuer="", supabase_jwt_secret=secret)
    tok = _make_hs_token(secret, iss="https://demo.supabase.co/auth/v1")
    with pytest.raises(AppError) as exc:
        decode_supabase_jwt(tok, settings)
    assert exc.value.status_code == 500
    assert exc.value.code == "AUTH_CONFIG_ERROR"


def test_jwt_verifies_rs256_via_jwks_with_strict_issuer(monkeypatch: pytest.MonkeyPatch) -> None:
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public_key = private_key.public_key()
    settings = Settings(supabase_url="https://demo.supabase.co", supabase_jwt_algorithm="RS256")

    now = int(time.time())
    tok = jwt.encode(
        {"sub": str(uuid.uuid4()), "aud": "authenticated", "iss": "https://demo.supabase.co/auth/v1", "exp": now + 300},
        private_key,
        algorithm="RS256",
        headers={"kid": "test-kid"},
    )

    class StubJwkClient:
        def get_signing_key_from_jwt(self, _token: str):
            return SimpleNamespace(key=public_key)

    monkeypatch.setattr("app.core.security._get_jwk_client", lambda _url: StubJwkClient())
    decoded = decode_supabase_jwt(tok, settings)
    assert decoded["iss"] == "https://demo.supabase.co/auth/v1"


def _build_request(peer_ip: str, xff: str | None = None) -> Request:
    headers = []
    if xff is not None:
        headers.append((b"x-forwarded-for", xff.encode("latin-1")))
    scope = {
        "type": "http",
        "method": "GET",
        "path": "/api/v1/detection/potholes",
        "headers": headers,
        "client": (peer_ip, 12345),
    }
    return Request(scope)


def test_rate_limit_ignores_xff_when_proxy_untrusted(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("TRUST_PROXY_HEADERS", "false")
    get_settings.cache_clear()
    req = _build_request("198.51.100.10", "1.2.3.4")
    assert get_trusted_client_ip(req) == "198.51.100.10"
    get_settings.cache_clear()


def test_rate_limit_uses_rightmost_proxy_hop_preventing_spoofing(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("TRUST_PROXY_HEADERS", "true")
    monkeypatch.setenv("TRUSTED_PROXY_HOPS", "1")
    get_settings.cache_clear()
    # Client spoofed 9.9.9.9 and 8.8.8.8; Render proxy appended true client IP 203.0.113.5
    req = _build_request("10.0.0.1", "9.9.9.9, 8.8.8.8, 203.0.113.5")
    assert get_trusted_client_ip(req) == "203.0.113.5"

    bad_req = _build_request("10.0.0.1", "not-an-ip")
    assert get_trusted_client_ip(bad_req) == "10.0.0.1"
    get_settings.cache_clear()


def test_rate_limit_key_uses_verified_user_id_and_falls_back_to_ip(monkeypatch: pytest.MonkeyPatch) -> None:
    secret = "super-secret-test-key-at-least-32-bytes"
    monkeypatch.setenv("SUPABASE_URL", "https://demo.supabase.co")
    monkeypatch.setenv("SUPABASE_JWT_SECRET", secret)
    monkeypatch.setenv("SUPABASE_JWT_ALGORITHM", "HS256")
    monkeypatch.setenv("TRUST_PROXY_HEADERS", "false")
    get_settings.cache_clear()

    tok = _make_hs_token(secret, iss="https://demo.supabase.co/auth/v1")
    scope_auth = {
        "type": "http",
        "method": "POST",
        "path": "/api/v1/reports",
        "headers": [(b"authorization", f"Bearer {tok}".encode("ascii"))],
        "client": ("198.51.100.20", 12345),
    }
    key_auth = get_rate_limit_key(Request(scope_auth))
    assert key_auth.startswith("user:")

    scope_forged = {
        "type": "http",
        "method": "POST",
        "path": "/api/v1/reports",
        "headers": [(b"authorization", b"Bearer forged.jwt.token")],
        "client": ("198.51.100.20", 12345),
    }
    assert get_rate_limit_key(Request(scope_forged)) == "ip:198.51.100.20"
    get_settings.cache_clear()
