"""In-app notification schemas."""

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class NotificationItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    report_id: uuid.UUID
    title: str
    message: str
    previous_status: str | None = None
    new_status: str
    is_read: bool
    read_at: datetime | None = None
    created_at: datetime


class NotificationsResponse(BaseModel):
    items: list[NotificationItem]
    unread_count: int
    total: int
