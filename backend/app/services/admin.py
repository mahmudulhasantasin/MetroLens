"""Admin moderation state machine, resolution evidence, and database-backed analytics."""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone

from fastapi import status
from sqlalchemy import String, case, func, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.db.models import DetectionLog, Report, ReportStatusHistory
from app.schemas.admin import (
    AdminAnalyticsResponse,
    AdminReportsResponse,
    AdminStatusUpdateRequest,
    AiAnalyticsMetrics,
    AreaDistributionItem,
    DailyReportCount,
    RecentActivityItem,
)
from app.schemas.report import ReportDetail
from app.services.notifications import create_status_notification
from app.services.reports import (
    _batch_sign_urls,
    _fetch_verification_stats,
    _report_select,
    _schema_caps,
    escape_like,
    fetch_report_history,
    to_report_detail,
)
from app.services.storage import StorageService

ALLOWED_TRANSITIONS: dict[str, set[str]] = {
    "pending": {"under_review", "verified", "rejected"},
    "submitted": {"under_review", "verified", "rejected"},
    "under_review": {"verified", "rejected"},
    "verified": {"in_progress", "resolved", "rejected"},
    "in_progress": {"resolved", "verified", "rejected"},
    "resolved": {"under_review"},
    "rejected": {"under_review"},
}


def list_admin_reports(
    db: Session,
    storage: StorageService,
    *,
    status_filter: str | None = None,
    issue_type: str | None = None,
    severity: str | None = None,
    ai_detected: bool | None = None,
    search: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> AdminReportsResponse:
    caps = _schema_caps(db)
    query = _report_select(caps)
    if status_filter:
        if status_filter in ("pending", "submitted"):
            query = query.where(Report.status.in_(("pending", "submitted")))
        else:
            query = query.where(Report.status == status_filter)
    if issue_type:
        query = query.where(Report.issue_type == issue_type)
    if severity:
        query = query.where(Report.severity == severity)
    if ai_detected is not None:
        query = query.where(Report.ai_detected.is_(ai_detected))
    if search and search.strip():
        pattern = f"%{escape_like(search.strip())}%"
        if caps.has_area_name:
            query = query.where(
                or_(
                    Report.description.ilike(pattern, escape="\\"),
                    Report.admin_notes.ilike(pattern, escape="\\"),
                    Report.area_name.ilike(pattern, escape="\\"),
                )
            )
        else:
            query = query.where(
                or_(
                    Report.description.ilike(pattern, escape="\\"),
                    Report.admin_notes.ilike(pattern, escape="\\"),
                )
            )

    total = (
        db.scalar(
            select(func.count()).select_from(
                query.with_only_columns(Report.id).order_by(None).subquery()
            )
        )
        or 0
    )
    rows = db.scalars(
        query.order_by(Report.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
    ).all()

    all_paths: list[str | None] = [r.image_path for r in rows]
    if caps.has_resolution_fields:
        all_paths.extend(r.resolution_image_path for r in rows)
    signed_map = _batch_sign_urls(storage, all_paths)
    ver_counts, _ = _fetch_verification_stats(db, [r.id for r in rows], viewer_id=None, caps=caps)

    items = [
        to_report_detail(
            r,
            signed_map.get(r.image_path),
            resolution_signed_url=(
                signed_map.get(r.resolution_image_path)
                if caps.has_resolution_fields and r.resolution_image_path
                else None
            ),
            caps=caps,
            verification_count=ver_counts.get(r.id, 0),
        )
        for r in rows
    ]
    return AdminReportsResponse(items=items, total=int(total), page=page, page_size=page_size)


def transition_report_status(
    db: Session,
    storage: StorageService,
    *,
    report_id: uuid.UUID,
    admin_id: uuid.UUID,
    payload: AdminStatusUpdateRequest,
) -> ReportDetail:
    caps = _schema_caps(db)
    report = db.scalars(_report_select(caps).where(Report.id == report_id)).first()
    if report is None:
        raise AppError("NOT_FOUND", "Report not found.", status.HTTP_404_NOT_FOUND)

    prev_status = report.status
    allowed = ALLOWED_TRANSITIONS.get(prev_status, set())
    if payload.status != prev_status and payload.status not in allowed:
        raise AppError(
            "INVALID_STATUS_TRANSITION",
            f"Cannot transition report from '{prev_status}' to '{payload.status}'.",
            status.HTTP_409_CONFLICT,
        )

    effective_reason = (payload.reason or payload.admin_notes or "").strip()
    if payload.status == "rejected" and len(effective_reason) < 5:
        raise AppError(
            "REJECTION_REASON_REQUIRED",
            "A clear rejection reason (at least 5 characters) is required.",
            status.HTTP_400_BAD_REQUEST,
        )

    now = datetime.now(timezone.utc)
    update_values: dict = {
        "status": payload.status,
        "reviewed_by": admin_id,
        "reviewed_at": now,
        "updated_at": now,
    }
    if payload.admin_notes is not None:
        update_values["admin_notes"] = payload.admin_notes.strip() or None
    elif payload.status == "rejected" and effective_reason:
        update_values["admin_notes"] = effective_reason

    if payload.severity is not None:
        update_values["severity"] = payload.severity
        update_values["severity_source"] = "admin_verified"

    stale_resolution_path: str | None = None
    if caps.has_resolution_fields:
        if payload.status == "resolved":
            update_values["resolved_by"] = admin_id
            update_values["resolved_at"] = now
        elif prev_status == "resolved" and payload.status != "resolved":
            stale_resolution_path = report.resolution_image_path
            update_values["resolution_image_path"] = None
            update_values["resolution_notes"] = None
            update_values["resolved_by"] = None
            update_values["resolved_at"] = None

    try:
        res = db.execute(
            update(Report)
            .where(Report.id == report_id, Report.status == prev_status)
            .values(**update_values)
        )
        if res.rowcount != 1:
            db.rollback()
            raise AppError(
                "CONCURRENT_MODIFICATION",
                "Report status was modified concurrently. Please refresh and retry.",
                status.HTTP_409_CONFLICT,
            )

        if payload.status != prev_status:
            if caps.has_status_history:
                hist = ReportStatusHistory(
                    report_id=report.id,
                    previous_status=prev_status,
                    new_status=payload.status,
                    changed_by=admin_id,
                    reason=effective_reason or None,
                    created_at=now,
                )
                db.add(hist)
                db.flush()
                transition_key = f"history:{hist.id}"
            else:
                transition_key = f"{report.id}:{prev_status}->{payload.status}:{now.isoformat()}"
            create_status_notification(
                db,
                user_id=report.user_id,
                report_id=report.id,
                transition_key=transition_key,
                previous_status=prev_status,
                new_status=payload.status,
                reason=effective_reason or None,
            )

        db.commit()
    except IntegrityError as exc:
        db.rollback()
        if "reports_status_check" in str(exc):
            raise AppError(
                "SCHEMA_MIGRATION_REQUIRED",
                "Database migration 004_priority2_lifecycle_and_evidence.sql must be applied for this status.",
                status.HTTP_409_CONFLICT,
            ) from exc
        raise

    if stale_resolution_path:
        storage.delete_object(stale_resolution_path)

    db.expire(report)
    report = db.scalars(_report_select(caps).where(Report.id == report_id)).first() or report
    res_path = report.resolution_image_path if caps.has_resolution_fields else None
    signed_map = _batch_sign_urls(storage, [report.image_path, res_path])
    history = fetch_report_history(db, report.id, caps=caps, include_moderator_ids=True)
    return to_report_detail(
        report,
        signed_map.get(report.image_path),
        resolution_signed_url=signed_map.get(res_path) if res_path else None,
        caps=caps,
        status_history=history,
    )


def attach_resolution_evidence(
    db: Session,
    storage: StorageService,
    *,
    report_id: uuid.UUID,
    admin_id: uuid.UUID,
    clean_image_bytes: bytes,
    image_ext: str,
    image_mime: str,
    resolution_notes: str,
    mark_resolved: bool = True,
) -> ReportDetail:
    caps = _schema_caps(db)
    if not caps.has_resolution_fields:
        raise AppError(
            "SCHEMA_MIGRATION_REQUIRED",
            "Database migration 004_priority2_lifecycle_and_evidence.sql must be applied before uploading resolution evidence.",
            status.HTTP_409_CONFLICT,
        )

    report = db.scalars(_report_select(caps).where(Report.id == report_id)).first()
    if report is None:
        raise AppError("NOT_FOUND", "Report not found.", status.HTTP_404_NOT_FOUND)

    if report.status not in ("verified", "in_progress", "resolved"):
        raise AppError(
            "INVALID_STATUS_TRANSITION",
            "Resolution evidence can only be attached to verified, in-progress, or resolved reports.",
            status.HTTP_409_CONFLICT,
        )

    clean_notes = resolution_notes.strip()
    if len(clean_notes) < 5:
        raise AppError(
            "VALIDATION_ERROR",
            "Resolution description must be at least 5 characters.",
            status.HTTP_400_BAD_REQUEST,
        )

    old_res_path = report.resolution_image_path
    res_path = storage.upload_resolution_image(report.id, clean_image_bytes, image_ext, image_mime)
    now = datetime.now(timezone.utc)
    prev_status = report.status
    becomes_resolved = mark_resolved or prev_status == "resolved"

    try:
        report.resolution_image_path = res_path
        report.resolution_notes = clean_notes
        report.reviewed_by = admin_id
        report.reviewed_at = now
        if becomes_resolved:
            report.resolved_by = admin_id
            report.resolved_at = now

        if mark_resolved and prev_status != "resolved":
            report.status = "resolved"
            if caps.has_status_history:
                hist = ReportStatusHistory(
                    report_id=report.id,
                    previous_status=prev_status,
                    new_status="resolved",
                    changed_by=admin_id,
                    reason=clean_notes,
                    created_at=now,
                )
                db.add(hist)
                db.flush()
                transition_key = f"history:{hist.id}"
            else:
                transition_key = f"{report.id}:{prev_status}->resolved:{now.isoformat()}"
            create_status_notification(
                db,
                user_id=report.user_id,
                report_id=report.id,
                transition_key=transition_key,
                previous_status=prev_status,
                new_status="resolved",
                reason=clean_notes,
            )

        db.commit()
    except Exception:
        db.rollback()
        storage.delete_object(res_path)
        raise

    if old_res_path and old_res_path != res_path:
        storage.delete_object(old_res_path)

    db.refresh(report)
    signed_map = _batch_sign_urls(storage, [report.image_path, report.resolution_image_path])
    history = fetch_report_history(db, report.id, caps=caps, include_moderator_ids=True)
    return to_report_detail(
        report,
        signed_map.get(report.image_path),
        resolution_signed_url=signed_map.get(report.resolution_image_path),
        caps=caps,
        status_history=history,
    )


def get_admin_analytics(db: Session) -> AdminAnalyticsResponse:
    caps = _schema_caps(db)
    status_rows = db.execute(select(Report.status, func.count(Report.id)).group_by(Report.status)).all()
    reports_by_status = {
        "pending": 0,
        "under_review": 0,
        "verified": 0,
        "in_progress": 0,
        "resolved": 0,
        "rejected": 0,
    }
    total_reports = 0
    for key, cnt in status_rows:
        c = int(cnt)
        total_reports += c
        norm_key = "pending" if key == "submitted" else str(key)
        reports_by_status[norm_key] = reports_by_status.get(norm_key, 0) + c

    type_rows = db.execute(select(Report.issue_type, func.count(Report.id)).group_by(Report.issue_type)).all()
    reports_by_issue_type = {
        "pothole": 0,
        "waterlogging": 0,
        "garbage": 0,
        "broken_streetlight": 0,
        "damaged_sidewalk": 0,
        "road_sign_damage": 0,
        "other": 0,
    }
    for key, cnt in type_rows:
        reports_by_issue_type[str(key)] = int(cnt)

    sev_rows = db.execute(select(Report.severity, func.count(Report.id)).group_by(Report.severity)).all()
    reports_by_severity = {"high": 0, "medium": 0, "low": 0}
    for key, cnt in sev_rows:
        reports_by_severity[str(key)] = int(cnt)

    area_distribution: list[AreaDistributionItem] = []
    if caps.has_area_name:
        area_label = func.coalesce(func.nullif(func.trim(Report.area_name), ""), "Unspecified Area")
        unresolved_case = case((Report.status.notin_(("resolved", "rejected")), 1), else_=0)
        area_rows = db.execute(
            select(
                area_label.label("area"),
                func.count(Report.id).label("total"),
                func.coalesce(func.sum(unresolved_case), 0).label("unresolved"),
            )
            .group_by(area_label)
            .order_by(func.count(Report.id).desc())
            .limit(8)
        ).all()
        area_distribution = [
            AreaDistributionItem(
                area_name=str(area),
                total=int(tot),
                unresolved=int(unres or 0),
            )
            for area, tot, unres in area_rows
        ]

    recent_rows = db.scalars(
        _report_select(caps).order_by(Report.updated_at.desc()).limit(6)
    ).all()
    recent_activity = [
        RecentActivityItem(
            id=r.id,
            issue_type=r.issue_type,  # type: ignore[arg-type]
            status=r.status,  # type: ignore[arg-type]
            severity=r.severity,  # type: ignore[arg-type]
            area_name=r.area_name if caps.has_area_name else None,
            description=r.description,
            updated_at=r.updated_at,
        )
        for r in recent_rows
    ]

    total_inferences = db.scalar(select(func.count(DetectionLog.id))) or 0
    avg_ms = db.scalar(
        select(func.avg(DetectionLog.inference_duration_ms)).where(DetectionLog.status == "success")
    )
    ai_detected_reports = db.scalar(select(func.count(Report.id)).where(Report.ai_detected.is_(True))) or 0
    user_confirmed_ai = db.scalar(
        select(func.count(Report.id)).where(Report.user_confirmed_ai.is_(True))
    ) or 0

    cutoff = datetime.now(timezone.utc) - timedelta(days=14)
    day_col = func.date(Report.created_at, type_=String)
    daily_rows = db.execute(
        select(day_col, func.count(Report.id))
        .where(Report.created_at >= cutoff)
        .group_by(day_col)
        .order_by(day_col.asc())
    ).all()

    return AdminAnalyticsResponse(
        total_reports=total_reports,
        reports_by_status=reports_by_status,
        reports_by_issue_type=reports_by_issue_type,
        reports_by_severity=reports_by_severity,
        area_distribution=area_distribution,
        recent_activity=recent_activity,
        ai_metrics=AiAnalyticsMetrics(
            total_inferences=int(total_inferences),
            avg_inference_time_ms=round(float(avg_ms), 1) if avg_ms is not None else None,
            ai_detected_reports=int(ai_detected_reports),
            user_confirmed_ai_reports=int(user_confirmed_ai),
        ),
        daily_counts=[DailyReportCount(date=str(d), count=int(c)) for d, c in daily_rows],
    )
