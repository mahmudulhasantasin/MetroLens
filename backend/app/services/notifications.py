"""In-app notification persistence, deduplication, and owner queries."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import status
from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.db.models import Notification
from app.schemas.notification import NotificationItem, NotificationsResponse
from app.services.reports import _schema_caps


def create_status_notification(
    db: Session,
    *,
    user_id: uuid.UUID,
    report_id: uuid.UUID,
    transition_key: str,
    previous_status: str,
    new_status: str,
    reason: str | None = None,
) -> None:
    """Persist a deduplicated notification for the report owner when status changes."""
    caps = _schema_caps(db)
    if not caps.has_notifications:
        return

    existing = db.scalar(
        select(Notification.id).where(
            Notification.user_id == user_id,
            Notification.transition_key == transition_key,
        )
    )
    if existing is not None:
        return

    pretty_new = new_status.replace("_", " ").title()
    short_ref = f"ML-{str(report_id).replace('-', '').upper()[:8]}"
    title = f"Report {short_ref} updated: {pretty_new}"
    msg = (
        f"Your report {short_ref} moved from {previous_status.replace('_', ' ')} "
        f"to {new_status.replace('_', ' ')}."
    )
    if reason and reason.strip():
        msg = f"{msg} Note: {reason.strip()}"

    note = Notification(
        user_id=user_id,
        report_id=report_id,
        transition_key=transition_key,
        title=title,
        message=msg,
        previous_status=previous_status,
        new_status=new_status,
        is_read=False,
    )
    try:
        with db.begin_nested():
            db.add(note)
            db.flush()
    except IntegrityError:
        # Duplicate transition_key safely ignored.
        pass


def list_user_notifications(
    db: Session,
    *,
    user_id: uuid.UUID,
    page: int = 1,
    page_size: int = 20,
) -> NotificationsResponse:
    caps = _schema_caps(db)
    if not caps.has_notifications:
        return NotificationsResponse(items=[], unread_count=0, total=0)

    total = db.scalar(select(func.count(Notification.id)).where(Notification.user_id == user_id)) or 0
    unread = (
        db.scalar(
            select(func.count(Notification.id)).where(
                Notification.user_id == user_id,
                Notification.is_read.is_(False),
            )
        )
        or 0
    )
    rows = db.scalars(
        select(Notification)
        .where(Notification.user_id == user_id)
        .order_by(Notification.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return NotificationsResponse(
        items=[NotificationItem.model_validate(r) for r in rows],
        unread_count=int(unread),
        total=int(total),
    )


def mark_notification_read(
    db: Session,
    *,
    notification_id: uuid.UUID,
    user_id: uuid.UUID,
) -> NotificationItem:
    caps = _schema_caps(db)
    if not caps.has_notifications:
        raise AppError(
            "SCHEMA_MIGRATION_REQUIRED",
            "Database migration 005_priority3_intelligence_and_notifications.sql must be applied.",
            status.HTTP_409_CONFLICT,
        )

    note = db.get(Notification, notification_id)
    if note is None:
        raise AppError("NOT_FOUND", "Notification not found.", status.HTTP_404_NOT_FOUND)
    if note.user_id != user_id:
        raise AppError("FORBIDDEN", "You do not have access to this notification.", status.HTTP_403_FORBIDDEN)

    if not note.is_read:
        note.is_read = True
        note.read_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(note)
    return NotificationItem.model_validate(note)


def mark_all_notifications_read(db: Session, *, user_id: uuid.UUID) -> int:
    caps = _schema_caps(db)
    if not caps.has_notifications:
        return 0
    now = datetime.now(timezone.utc)
    res = db.execute(
        update(Notification)
        .where(Notification.user_id == user_id, Notification.is_read.is_(False))
        .values(is_read=True, read_at=now)
    )
    db.commit()
    return int(res.rowcount or 0)
