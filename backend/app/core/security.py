"""Supabase JWT verification (JWKS asymmetric + optional HS256) and RBAC dependencies."""

from __future__ import annotations

import uuid
from dataclasses import dataclass

import jwt
from fastapi import Depends, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.db.models import Profile
from app.db.session import get_db

bearer_scheme = HTTPBearer(auto_error=False)
_jwk_clients: dict[str, PyJWKClient] = {}


@dataclass(frozen=True)
class AuthenticatedUser:
    user_id: uuid.UUID
    email: str | None
    full_name: str | None
    role: str


def _get_jwk_client(jwks_url: str) -> PyJWKClient:
    client = _jwk_clients.get(jwks_url)
    if client is None:
        client = PyJWKClient(jwks_url, cache_keys=True, lifespan=3600)
        _jwk_clients[jwks_url] = client
    return client


def decode_supabase_jwt(token: str, settings: Settings) -> dict:
    """Verify and decode a Supabase-issued JWT."""
    try:
        header = jwt.get_unverified_header(token)
        alg = (header.get("alg") or settings.supabase_jwt_algorithm or "ES256").upper()
    except jwt.PyJWTError as exc:
        raise AppError("INVALID_TOKEN", "Malformed authentication token.", status.HTTP_401_UNAUTHORIZED) from exc

    issuer = settings.resolved_jwt_issuer
    if not issuer:
        raise AppError(
            "AUTH_CONFIG_ERROR",
            "SUPABASE_URL or SUPABASE_JWT_ISSUER must be configured to validate JWT issuer.",
            status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    decode_kwargs: dict = {
        "audience": "authenticated",
        "issuer": issuer,
        "options": {"require": ["exp", "sub", "aud", "iss"]},
    }

    try:
        if alg.startswith("HS"):
            if not settings.supabase_jwt_secret:
                raise AppError(
                    "AUTH_CONFIG_ERROR",
                    "HS256 token received but SUPABASE_JWT_SECRET is not configured.",
                    status.HTTP_500_INTERNAL_SERVER_ERROR,
                )
            return jwt.decode(token, settings.supabase_jwt_secret, algorithms=[alg], **decode_kwargs)

        jwks_url = settings.resolved_jwks_url
        if not jwks_url:
            raise AppError(
                "AUTH_CONFIG_ERROR",
                "SUPABASE_URL or SUPABASE_JWKS_URL must be configured for JWKS verification.",
                status.HTTP_500_INTERNAL_SERVER_ERROR,
            )
        signing_key = _get_jwk_client(jwks_url).get_signing_key_from_jwt(token)
        return jwt.decode(token, signing_key.key, algorithms=["ES256", "RS256"], **decode_kwargs)
    except AppError:
        raise
    except jwt.ExpiredSignatureError as exc:
        raise AppError("TOKEN_EXPIRED", "Authentication token has expired.", status.HTTP_401_UNAUTHORIZED) from exc
    except jwt.PyJWTError as exc:
        raise AppError("INVALID_TOKEN", "Authentication token verification failed.", status.HTTP_401_UNAUTHORIZED) from exc


def ensure_profile(db: Session, user_id: uuid.UUID, email: str | None, full_name: str | None) -> Profile:
    """Fetch existing profile or provision a default citizen profile."""
    profile = db.get(Profile, user_id)
    if profile is None:
        fallback_name = full_name or (email.split("@", 1)[0] if email else None)
        profile = Profile(id=user_id, full_name=fallback_name, role="citizen")
        db.add(profile)
        db.commit()
        db.refresh(profile)
    return profile


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
) -> AuthenticatedUser:
    """Require a valid Supabase Bearer JWT and return the backed profile."""
    if credentials is None or not credentials.credentials:
        raise AppError("UNAUTHORIZED", "Authorization Bearer token is required.", status.HTTP_401_UNAUTHORIZED)

    payload = decode_supabase_jwt(credentials.credentials, settings)
    sub = payload.get("sub")
    if not sub:
        raise AppError("INVALID_TOKEN", "Token subject claim is missing.", status.HTTP_401_UNAUTHORIZED)

    try:
        user_id = uuid.UUID(str(sub))
    except ValueError as exc:
        raise AppError("INVALID_TOKEN", "Token subject claim is not a valid UUID.", status.HTTP_401_UNAUTHORIZED) from exc

    email = payload.get("email")
    user_meta = payload.get("user_metadata") or {}
    full_name = None
    if isinstance(user_meta, dict):
        # Google/OAuth identities expose "name"; email sign-ups use "full_name".
        full_name = user_meta.get("full_name") or user_meta.get("name")
    profile = ensure_profile(db, user_id, email, full_name)

    return AuthenticatedUser(
        user_id=profile.id,
        email=email,
        full_name=profile.full_name,
        role=profile.role,
    )


def require_admin(user: AuthenticatedUser = Depends(get_current_user)) -> AuthenticatedUser:
    """Restrict route access to users with profiles.role == 'admin'."""
    if user.role != "admin":
        raise AppError("FORBIDDEN", "Administrator role is required.", status.HTTP_403_FORBIDDEN)
    return user


def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
) -> AuthenticatedUser | None:
    """Resolve authenticated user when Bearer header is supplied, or None for anonymous callers."""
    if credentials is None or not credentials.credentials:
        return None
    try:
        return get_current_user(credentials=credentials, settings=settings, db=db)
    except AppError as exc:
        if exc.code == "AUTH_CONFIG_ERROR" or exc.status_code >= status.HTTP_500_INTERNAL_SERVER_ERROR:
            raise
        return None
