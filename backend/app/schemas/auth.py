"""Authentication verification schemas."""

from __future__ import annotations

import uuid

from pydantic import BaseModel


class AuthVerifyResponse(BaseModel):
    user_id: uuid.UUID
    email: str | None = None
    full_name: str | None = None
    role: str
