"""Authentication verification router."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.core.security import AuthenticatedUser, get_current_user
from app.schemas.auth import AuthVerifyResponse

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/verify", response_model=AuthVerifyResponse)
def verify_session(user: AuthenticatedUser = Depends(get_current_user)) -> AuthVerifyResponse:
    return AuthVerifyResponse(
        user_id=user.user_id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
    )
