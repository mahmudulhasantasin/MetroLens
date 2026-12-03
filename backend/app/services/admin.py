"""Admin moderation state machine and database-backed analytics."""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone

from fastapi import status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.db.models import DetectionLog, Report
from app.schemas.admin import (
    AdminAnalyticsResponse,
    AdminReportsResponse,
    AdminStatusUpdateRequest,
    AiAnalyticsMetrics,
    DailyReportCount,
)
from app.schemas.report import ReportDetail
from app.services.reports import to_report_detail
from app.services.storage import StorageService

ALLOWED_TRANSITIONS: dict[str, set[str]] = {
    "pending": {"under_review", "verified", "rejected"},
    "under_review": {"verified", "rejected", "resolved"},
    "verified": {"resolved", "rejected"},
    "resolved": {"under_review"},
    "rejected": {"under_review"},
}


def list_admin_reports(
    db: Session,
    storage: StorageService,
    *,
    status_filter: str | None = None,
    issue_type: str | None = None,
    ai_detected: bool | None = None,
    search: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> AdminReportsResponse:
    query = select(Report)
    if status_filter:
        query = query.where(Report.status == status_filter)
    if issue_type:
        query = query.where(Report.issue_type == issue_type)
    if ai_detected is not None:
        query = query.where(Report.ai_detected.is_(ai_detected))
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.where(or_(Report.description.ilike(pattern), Report.admin_notes.ilike(pattern)))

    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    rows = db.scalars(
        query.order_by(Report.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
    ).all()
    items = [to_report_detail(r, storage.create_signed_url(r.image_path)) for r in rows]
    return AdminReportsResponse(items=items, total=int(total), page=page, page_size=page_size)


def transition_report_status(
    db: Session,
    storage: StorageService,
    *,
    report_id: uuid.UUID,
    admin_id: uuid.UUID,
    payload: AdminStatusUpdateRequest,
) -> ReportDetail:
    report = db.get(Report, report_id)
    if report is None:
        raise AppError("NOT_FOUND", "Report not found.", status.HTTP_404_NOT_FOUND)

    allowed = ALLOWED_TRANSITIONS.get(report.status, set())
    if payload.status != report.status and payload.status not in allowed:
        raise AppError(
            "INVALID_STATUS_TRANSITION",
            f"Cannot transition report from '{report.status}' to '{payload.status}'.",
            status.HTTP_409_CONFLICT,
        )

    report.status = payload.status
    if payload.admin_notes is not None:
        report.admin_notes = payload.admin_notes.strip() or None
    if payload.severity is not None:
        report.severity = payload.severity
        report.severity_source = "admin_verified"
    report.reviewed_by = admin_id
    report.reviewed_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(report)
    return to_report_detail(report, storage.create_signed_url(report.image_path))


def get_admin_analytics(db: Session) -> AdminAnalyticsResponse:
    status_rows = db.execute(select(Report.status, func.count(Report.id)).group_by(Report.status)).all()
    reports_by_status = {"pending": 0, "under_review": 0, "verified": 0, "resolved": 0, "rejected": 0}
    for key, cnt in status_rows:
        reports_by_status[str(key)] = int(cnt)

    type_rows = db.execute(select(Report.issue_type, func.count(Report.id)).group_by(Report.issue_type)).all()
    reports_by_issue_type = {"pothole": 0, "garbage": 0, "waterlogging": 0, "other": 0}
    for key, cnt in type_rows:
        reports_by_issue_type[str(key)] = int(cnt)

    total_inferences = db.scalar(select(func.count(DetectionLog.id))) or 0
    avg_ms = db.scalar(
        select(func.avg(DetectionLog.inference_duration_ms)).where(DetectionLog.status == "success")
    )
    ai_detected_reports = db.scalar(select(func.count(Report.id)).where(Report.ai_detected.is_(True))) or 0
    user_confirmed_ai = db.scalar(
        select(func.count(Report.id)).where(Report.user_confirmed_ai.is_(True))
    ) or 0

    cutoff = datetime.now(timezone.utc) - timedelta(days=14)
    recent_dates = db.scalars(
        select(Report.created_at).where(Report.created_at >= cutoff).order_by(Report.created_at.asc())
    ).all()
    day_buckets: dict[str, int] = {}
    for dt in recent_dates:
        day_str = dt.date().isoformat()
        day_buckets[day_str] = day_buckets.get(day_str, 0) + 1

    return AdminAnalyticsResponse(
        reports_by_status=reports_by_status,
        reports_by_issue_type=reports_by_issue_type,
        ai_metrics=AiAnalyticsMetrics(
            total_inferences=int(total_inferences),
            avg_inference_time_ms=round(float(avg_ms), 1) if avg_ms is not None else None,
            ai_detected_reports=int(ai_detected_reports),
            user_confirmed_ai_reports=int(user_confirmed_ai),
        ),
        daily_counts=[DailyReportCount(date=d, count=c) for d, c in sorted(day_buckets.items())],
    )
