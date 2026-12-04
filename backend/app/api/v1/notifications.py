"""Owner-scoped in-app notification routes."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.security import AuthenticatedUser, get_current_user
from app.db.session import get_db
from app.schemas.notification import NotificationItem, NotificationsResponse
from app.services.notifications import (
    list_user_notifications,
    mark_all_notifications_read,
    mark_notification_read,
)

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=NotificationsResponse)
def get_my_notifications(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=50),
    user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationsResponse:
    return list_user_notifications(db, user_id=user.user_id, page=page, page_size=page_size)


@router.patch("/{notification_id}/read", response_model=NotificationItem)
def read_single_notification(
    notification_id: uuid.UUID,
    user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationItem:
    return mark_notification_read(db, notification_id=notification_id, user_id=user.user_id)


@router.post("/read-all")
def read_all_notifications(
    user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, int]:
    updated = mark_all_notifications_read(db, user_id=user.user_id)
    return {"marked_read": updated}
