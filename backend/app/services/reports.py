"""Citizen and public report business logic."""

from __future__ import annotations

import uuid

from fastapi import status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.db.models import DetectionLog, Report
from app.schemas.detection import DetectionItem
from app.schemas.report import (
    IssueType,
    LocationSource,
    MyReportsResponse,
    PublicReportItem,
    PublicReportsResponse,
    PublicStatsResponse,
    ReportDetail,
    ReportSummaryCounts,
    ReportUpdateRequest,
    SeverityLevel,
    SeveritySource,
)
from app.services.detection import compute_heuristic_severity
from app.services.storage import StorageService

PUBLIC_VISIBLE_STATUSES = ("verified", "resolved")


def to_report_detail(report: Report, signed_url: str | None = None) -> ReportDetail:
    return ReportDetail(
        id=report.id,
        user_id=report.user_id,
        issue_type=report.issue_type,  # type: ignore[arg-type]
        description=report.description,
        image_url=signed_url,
        latitude=report.latitude,
        longitude=report.longitude,
        location_source=report.location_source,  # type: ignore[arg-type]
        ai_detected=report.ai_detected,
        user_confirmed_ai=report.user_confirmed_ai,
        ai_confidence=report.ai_confidence,
        bounding_boxes=report.bounding_boxes or [],
        severity=report.severity,  # type: ignore[arg-type]
        severity_source=report.severity_source,  # type: ignore[arg-type]
        status=report.status,  # type: ignore[arg-type]
        admin_notes=report.admin_notes,
        reviewed_by=report.reviewed_by,
        reviewed_at=report.reviewed_at,
        created_at=report.created_at,
        updated_at=report.updated_at,
    )


def create_report(
    db: Session,
    storage: StorageService,
    *,
    user_id: uuid.UUID,
    clean_image_bytes: bytes,
    image_ext: str,
    image_mime: str,
    issue_type: IssueType,
    description: str,
    latitude: float,
    longitude: float,
    location_source: LocationSource,
    severity: SeverityLevel,
    severity_source: SeveritySource,
    detection_log_id: uuid.UUID | None,
    user_confirmed_ai: bool | None,
) -> ReportDetail:
    """Validate detection log provenance, store private image, and persist report."""
    ai_detected = False
    ai_confidence: float | None = None
    bounding_boxes: list[dict] = []
    linked_log: DetectionLog | None = None

    if issue_type != "pothole":
        # Non-pothole issues are strictly manual in MVP.
        if severity_source == "heuristic_bbox":
            raise AppError(
                "INVALID_SEVERITY_SOURCE",
                "Heuristic bbox severity is only valid for AI-screened pothole reports.",
                status.HTTP_400_BAD_REQUEST,
            )
        user_confirmed_ai = None
    else:
        if detection_log_id is not None:
            linked_log = db.get(DetectionLog, detection_log_id)
            if linked_log is None or linked_log.user_id != user_id:
                raise AppError(
                    "INVALID_DETECTION_LOG",
                    "Referenced detection_log_id was not found for this user.",
                    status.HTTP_400_BAD_REQUEST,
                )
            if linked_log.report_id is not None:
                raise AppError(
                    "DETECTION_LOG_ALREADY_USED",
                    "This detection run is already attached to another report.",
                    status.HTTP_409_CONFLICT,
                )
            ai_detected = linked_log.detection_count > 0
            ai_confidence = linked_log.max_confidence
            bounding_boxes = linked_log.detections or []
            if ai_detected and user_confirmed_ai is None:
                raise AppError(
                    "CONFIRMATION_REQUIRED",
                    "Please confirm or reject the AI pothole detection before submitting.",
                    status.HTTP_400_BAD_REQUEST,
                )

        if severity_source == "heuristic_bbox":
            if linked_log is None or not ai_detected:
                raise AppError(
                    "INVALID_SEVERITY_SOURCE",
                    "Heuristic bbox severity requires a detection_log_id with detected potholes.",
                    status.HTTP_400_BAD_REQUEST,
                )
            parsed_items = [DetectionItem.model_validate(item) for item in bounding_boxes]
            computed_sev = compute_heuristic_severity(
                parsed_items, linked_log.image_width, linked_log.image_height
            )
            if computed_sev is None:
                raise AppError(
                    "INVALID_SEVERITY_SOURCE",
                    "Could not derive heuristic severity from detection log.",
                    status.HTTP_400_BAD_REQUEST,
                )
            severity = computed_sev

    image_path = storage.upload_report_image(user_id, clean_image_bytes, image_ext, image_mime)
    report = Report(
        user_id=user_id,
        issue_type=issue_type,
        description=description.strip(),
        image_path=image_path,
        latitude=latitude,
        longitude=longitude,
        location_source=location_source,
        ai_detected=ai_detected,
        user_confirmed_ai=user_confirmed_ai,
        ai_confidence=ai_confidence,
        bounding_boxes=bounding_boxes,
        severity=severity,
        severity_source=severity_source,
        status="pending",
    )
    try:
        db.add(report)
        db.flush()
        if linked_log is not None:
            linked_log.report_id = report.id
        db.commit()
        db.refresh(report)
    except Exception:
        db.rollback()
        storage.delete_object(image_path)
        raise

    signed_url = storage.create_signed_url(report.image_path)
    return to_report_detail(report, signed_url)


def list_my_reports(
    db: Session,
    storage: StorageService,
    *,
    user_id: uuid.UUID,
    status_filter: str | None = None,
    issue_type: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> MyReportsResponse:
    base = select(Report).where(Report.user_id == user_id)
    if status_filter:
        base = base.where(Report.status == status_filter)
    if issue_type:
        base = base.where(Report.issue_type == issue_type)

    total = db.scalar(select(func.count()).select_from(base.subquery())) or 0
    rows = db.scalars(
        base.order_by(Report.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
    ).all()

    summary_rows = db.execute(
        select(Report.status, func.count(Report.id))
        .where(Report.user_id == user_id)
        .group_by(Report.status)
    ).all()
    counts = {row[0]: int(row[1]) for row in summary_rows}
    summary = ReportSummaryCounts(
        total=sum(counts.values()),
        pending=counts.get("pending", 0),
        under_review=counts.get("under_review", 0),
        verified=counts.get("verified", 0),
        resolved=counts.get("resolved", 0),
        rejected=counts.get("rejected", 0),
    )

    items = [to_report_detail(r, storage.create_signed_url(r.image_path)) for r in rows]
    return MyReportsResponse(items=items, total=int(total), page=page, page_size=page_size, summary=summary)


def get_report_for_actor(
    db: Session,
    storage: StorageService,
    *,
    report_id: uuid.UUID,
    actor_id: uuid.UUID,
    actor_role: str,
) -> ReportDetail:
    report = db.get(Report, report_id)
    if report is None:
        raise AppError("NOT_FOUND", "Report not found.", status.HTTP_404_NOT_FOUND)
    if actor_role != "admin" and report.user_id != actor_id:
        raise AppError("FORBIDDEN", "You do not have access to this report.", status.HTTP_403_FORBIDDEN)
    return to_report_detail(report, storage.create_signed_url(report.image_path))


def update_pending_report(
    db: Session,
    storage: StorageService,
    *,
    report_id: uuid.UUID,
    actor_id: uuid.UUID,
    patch: ReportUpdateRequest,
) -> ReportDetail:
    report = db.get(Report, report_id)
    if report is None:
        raise AppError("NOT_FOUND", "Report not found.", status.HTTP_404_NOT_FOUND)
    if report.user_id != actor_id:
        raise AppError("FORBIDDEN", "Only the report owner can edit this report.", status.HTTP_403_FORBIDDEN)
    if report.status != "pending":
        raise AppError(
            "REPORT_LOCKED",
            "Only pending reports can be edited by citizens.",
            status.HTTP_409_CONFLICT,
        )

    if patch.description is not None:
        report.description = patch.description.strip()
    if patch.latitude is not None:
        report.latitude = patch.latitude
    if patch.longitude is not None:
        report.longitude = patch.longitude
    if patch.location_source is not None:
        report.location_source = patch.location_source
    if patch.severity is not None:
        report.severity = patch.severity
        report.severity_source = "user_provided"

    db.commit()
    db.refresh(report)
    return to_report_detail(report, storage.create_signed_url(report.image_path))


def list_public_reports(
    db: Session,
    *,
    issue_type: str | None = None,
    status_filter: str | None = None,
    min_lat: float | None = None,
    max_lat: float | None = None,
    min_lng: float | None = None,
    max_lng: float | None = None,
    page: int = 1,
    page_size: int = 50,
) -> PublicReportsResponse:
    """Return ONLY verified or resolved reports with zero PII or private storage paths."""
    allowed_statuses = (status_filter,) if status_filter in PUBLIC_VISIBLE_STATUSES else PUBLIC_VISIBLE_STATUSES
    query = select(Report).where(Report.status.in_(allowed_statuses))

    if issue_type:
        query = query.where(Report.issue_type == issue_type)
    if min_lat is not None:
        query = query.where(Report.latitude >= min_lat)
    if max_lat is not None:
        query = query.where(Report.latitude <= max_lat)
    if min_lng is not None:
        query = query.where(Report.longitude >= min_lng)
    if max_lng is not None:
        query = query.where(Report.longitude <= max_lng)

    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    rows = db.scalars(
        query.order_by(Report.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
    ).all()

    items = [
        PublicReportItem(
            id=r.id,
            issue_type=r.issue_type,  # type: ignore[arg-type]
            description=r.description,
            latitude=r.latitude,
            longitude=r.longitude,
            ai_detected=r.ai_detected,
            ai_confidence=r.ai_confidence,
            severity=r.severity,  # type: ignore[arg-type]
            severity_source=r.severity_source,  # type: ignore[arg-type]
            status=r.status,  # type: ignore[arg-type]
            created_at=r.created_at,
            updated_at=r.updated_at,
        )
        for r in rows
    ]
    return PublicReportsResponse(items=items, total=int(total), page=page, page_size=page_size)


def get_public_stats(db: Session) -> PublicStatsResponse:
    total = db.scalar(select(func.count(Report.id))) or 0
    verified = db.scalar(select(func.count(Report.id)).where(Report.status == "verified")) or 0
    resolved = db.scalar(select(func.count(Report.id)).where(Report.status == "resolved")) or 0
    return PublicStatsResponse(
        total_reports=int(total),
        verified_reports=int(verified),
        resolved_reports=int(resolved),
    )
