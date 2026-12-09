"""Citizen, intelligence, and public report business logic."""

from __future__ import annotations

import math
import re
import uuid
import weakref
from dataclasses import dataclass
from typing import Any

from fastapi import status
from sqlalchemy import case, column, func, inspect, insert, or_, select, table
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, load_only

from app.core.errors import AppError
from app.db.models import (
    DetectionLog,
    Profile,
    Report,
    ReportStatusHistory,
    ReportVerification,
    utcnow,
)
from app.schemas.detection import DetectionItem
from app.schemas.report import (
    AreaHealthItem,
    AreaHealthResponse,
    CommunityVerificationResponse,
    DepartmentInfo,
    DuplicateCheckResponse,
    DuplicateReportMatch,
    IssueType,
    JurisdictionInfo,
    LocationSource,
    MyReportsResponse,
    PriorityInfo,
    PublicReportItem,
    PublicReportsResponse,
    PublicStatsResponse,
    ReportDetail,
    ReportSummaryCounts,
    ReportUpdateRequest,
    SeverityLevel,
    SeveritySource,
    StatusHistoryItem,
)
from app.services.departments import resolve_department
from app.services.detection import compute_heuristic_severity
from app.services.jurisdiction import resolve_jurisdiction
from app.services.priority import compute_rule_based_priority
from app.services.storage import StorageService

PUBLIC_VISIBLE_STATUSES = ("verified", "in_progress", "resolved")
PUBLIC_VERIFIABLE_STATUSES = ("verified", "in_progress")


@dataclass(frozen=True)
class SchemaCapabilities:
    has_area_name: bool
    has_resolution_fields: bool
    has_status_history: bool
    has_verifications: bool
    has_notifications: bool


_SCHEMA_CACHE: weakref.WeakKeyDictionary[Any, SchemaCapabilities] = weakref.WeakKeyDictionary()
_FALLBACK_SCHEMA_CACHE: dict[int, SchemaCapabilities] = {}

_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
_PHONE_RE = re.compile(r"(?<!\w)(?:\+?\d[\d\s\-().]{6,}\d)(?!\w)")


def clear_schema_cache() -> None:
    """Clear cached schema capability flags (e.g., on DB re-initialization)."""
    _SCHEMA_CACHE.clear()
    _FALLBACK_SCHEMA_CACHE.clear()


def scrub_pii(text: str) -> str:
    """Mask email addresses and phone-like sequences before public display."""
    cleaned = _EMAIL_RE.sub("[redacted-email]", text)
    return _PHONE_RE.sub("[redacted-phone]", cleaned)


def escape_like(term: str) -> str:
    """Escape SQL LIKE/ILIKE wildcard characters."""
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _schema_caps(db: Session) -> SchemaCapabilities:
    """Detect optional migration 003/004/005 columns & tables safely per engine."""
    bind = db.get_bind()
    engine = getattr(bind, "engine", bind)
    try:
        cached = _SCHEMA_CACHE.get(engine)
    except TypeError:
        cached = _FALLBACK_SCHEMA_CACHE.get(id(engine))
    if cached is not None:
        return cached
    try:
        insp = inspect(bind)
        report_cols = {c["name"] for c in insp.get_columns("reports")}
        tables = set(insp.get_table_names())
        caps = SchemaCapabilities(
            has_area_name="area_name" in report_cols,
            has_resolution_fields={
                "resolution_image_path",
                "resolution_notes",
                "resolved_by",
                "resolved_at",
            }.issubset(report_cols),
            has_status_history="report_status_history" in tables,
            has_verifications="report_verifications" in tables,
            has_notifications="notifications" in tables,
        )
    except Exception:
        caps = SchemaCapabilities(
            has_area_name=False,
            has_resolution_fields=False,
            has_status_history=False,
            has_verifications=False,
            has_notifications=False,
        )
    try:
        _SCHEMA_CACHE[engine] = caps
    except TypeError:
        _FALLBACK_SCHEMA_CACHE[id(engine)] = caps
    return caps


def _report_select(caps: SchemaCapabilities):
    if caps.has_area_name and caps.has_resolution_fields:
        return select(Report)
    cols = [
        Report.id,
        Report.user_id,
        Report.issue_type,
        Report.description,
        Report.image_path,
        Report.latitude,
        Report.longitude,
        Report.location_source,
        Report.ai_detected,
        Report.user_confirmed_ai,
        Report.ai_confidence,
        Report.bounding_boxes,
        Report.severity,
        Report.severity_source,
        Report.status,
        Report.admin_notes,
        Report.reviewed_by,
        Report.reviewed_at,
        Report.created_at,
        Report.updated_at,
    ]
    if caps.has_area_name:
        cols.append(Report.area_name)
    if caps.has_resolution_fields:
        cols.extend(
            [
                Report.resolution_image_path,
                Report.resolution_notes,
                Report.resolved_by,
                Report.resolved_at,
            ]
        )
    return select(Report).options(load_only(*cols))


def _batch_sign_urls(storage: StorageService, paths: list[str | None]) -> dict[str, str | None]:
    clean = [p for p in paths if p]
    if not clean:
        return {}
    if hasattr(storage, "create_signed_urls"):
        return storage.create_signed_urls(clean)
    return {p: storage.create_signed_url(p) for p in dict.fromkeys(clean)}


def _fetch_verification_stats(
    db: Session,
    report_ids: list[uuid.UUID],
    *,
    viewer_id: uuid.UUID | None,
    caps: SchemaCapabilities,
) -> tuple[dict[uuid.UUID, int], set[uuid.UUID]]:
    if not caps.has_verifications or not report_ids:
        return {}, set()
    rows = db.execute(
        select(ReportVerification.report_id, func.count(ReportVerification.id))
        .where(ReportVerification.report_id.in_(report_ids))
        .group_by(ReportVerification.report_id)
    ).all()
    counts = {rid: int(cnt) for rid, cnt in rows}

    viewer_set: set[uuid.UUID] = set()
    if viewer_id is not None:
        v_rows = db.scalars(
            select(ReportVerification.report_id).where(
                ReportVerification.report_id.in_(report_ids),
                ReportVerification.user_id == viewer_id,
            )
        ).all()
        viewer_set = set(v_rows)
    return counts, viewer_set


def _priority_info(report: Report, verification_count: int) -> PriorityInfo:
    assessment = compute_rule_based_priority(
        severity=report.severity,
        issue_type=report.issue_type,
        created_at=report.created_at,
        verification_count=verification_count,
        status=report.status,
    )
    return PriorityInfo(
        score=assessment.score,
        level=assessment.level,
        source=assessment.source,
        reasons=assessment.reasons,
    )


def _jurisdiction_info(lat: float, lng: float) -> JurisdictionInfo:
    res = resolve_jurisdiction(lat, lng)
    return JurisdictionInfo(code=res.code, label_en=res.label_en, label_bn=res.label_bn)


def _department_info(issue_type: str) -> DepartmentInfo:
    dept = resolve_department(issue_type)
    return DepartmentInfo(
        code=dept.code,
        label_en=dept.label_en,
        label_bn=dept.label_bn,
        source=dept.source,
    )


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Compute great-circle distance in kilometers between two WGS84 points."""
    r = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lng = math.radians(lng2 - lng1)
    a = (
        math.sin(d_lat / 2.0) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(d_lng / 2.0) ** 2
    )
    return 2.0 * r * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))


def fetch_report_history(
    db: Session,
    report_id: uuid.UUID,
    *,
    caps: SchemaCapabilities,
    include_moderator_ids: bool,
) -> list[StatusHistoryItem]:
    if not caps.has_status_history:
        return []
    rows = db.execute(
        select(ReportStatusHistory, Profile.full_name, Profile.role)
        .outerjoin(Profile, Profile.id == ReportStatusHistory.changed_by)
        .where(ReportStatusHistory.report_id == report_id)
        .order_by(ReportStatusHistory.created_at.asc())
    ).all()
    items: list[StatusHistoryItem] = []
    for entry, full_name, role in rows:
        if include_moderator_ids:
            label = full_name or (role.capitalize() if role else "Moderator")
            changed_by = entry.changed_by
        else:
            label = "Civic Moderator" if role == "admin" else "System"
            changed_by = None
        items.append(
            StatusHistoryItem(
                id=entry.id,
                previous_status=entry.previous_status,
                new_status=entry.new_status,
                changed_by=changed_by,
                changed_by_label=label,
                reason=entry.reason,
                created_at=entry.created_at,
            )
        )
    return items


def to_report_detail(
    report: Report,
    signed_url: str | None = None,
    *,
    resolution_signed_url: str | None = None,
    caps: SchemaCapabilities | None = None,
    status_history: list[StatusHistoryItem] | None = None,
    verification_count: int = 0,
    viewer_verified: bool = False,
) -> ReportDetail:
    has_area = caps.has_area_name if caps is not None else True
    has_res = caps.has_resolution_fields if caps is not None else True
    is_resolved = report.status == "resolved"
    return ReportDetail(
        id=report.id,
        user_id=report.user_id,
        issue_type=report.issue_type,  # type: ignore[arg-type]
        description=report.description,
        area_name=report.area_name if has_area else None,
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
        resolution_image_url=resolution_signed_url if (has_res and is_resolved) else None,
        resolution_notes=report.resolution_notes if (has_res and is_resolved) else None,
        resolved_by=report.resolved_by if (has_res and is_resolved) else None,
        resolved_at=report.resolved_at if (has_res and is_resolved) else None,
        verification_count=verification_count,
        viewer_verified=viewer_verified,
        priority=_priority_info(report, verification_count),
        jurisdiction=_jurisdiction_info(report.latitude, report.longitude),
        assigned_department=_department_info(report.issue_type),
        status_history=status_history or [],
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
    area_name: str | None = None,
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
                "Please confirm or reject the AI hazard detection before submitting.",
                status.HTTP_400_BAD_REQUEST,
            )
    else:
        user_confirmed_ai = None if issue_type != "pothole" else user_confirmed_ai

    if severity_source == "heuristic_bbox":
        if linked_log is None or not ai_detected:
            raise AppError(
                "INVALID_SEVERITY_SOURCE",
                "Heuristic bbox severity requires a detection_log_id with detected hazards.",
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

    caps = _schema_caps(db)
    clean_area = area_name.strip() if area_name and area_name.strip() else None
    image_path = storage.upload_report_image(user_id, clean_image_bytes, image_ext, image_mime)
    report_id = uuid.uuid4()
    now = utcnow()

    try:
        if caps.has_area_name and caps.has_resolution_fields:
            report = Report(
                id=report_id,
                user_id=user_id,
                issue_type=issue_type,
                description=description.strip(),
                area_name=clean_area,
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
                created_at=now,
                updated_at=now,
            )
            db.add(report)
            db.flush()
            if linked_log is not None:
                linked_log.report_id = report.id
            db.commit()
            db.refresh(report)
            signed_url = storage.create_signed_url(report.image_path)
            return to_report_detail(report, signed_url, caps=caps)

        excluded = set()
        if not caps.has_area_name:
            excluded.add("area_name")
        if not caps.has_resolution_fields:
            excluded.update({"resolution_image_path", "resolution_notes", "resolved_by", "resolved_at"})

        compat_tbl = table(
            "reports",
            *[column(c.name, c.type) for c in Report.__table__.columns if c.name not in excluded],
        )
        values: dict = {
            "id": report_id,
            "user_id": user_id,
            "issue_type": issue_type,
            "description": description.strip(),
            "image_path": image_path,
            "latitude": latitude,
            "longitude": longitude,
            "location_source": location_source,
            "ai_detected": ai_detected,
            "user_confirmed_ai": user_confirmed_ai,
            "ai_confidence": ai_confidence,
            "bounding_boxes": bounding_boxes,
            "severity": severity,
            "severity_source": severity_source,
            "status": "pending",
            "created_at": now,
            "updated_at": now,
        }
        if caps.has_area_name:
            values["area_name"] = clean_area
        db.execute(insert(compat_tbl).values(**values))
        if linked_log is not None:
            linked_log.report_id = report_id
        db.commit()
        report = db.scalars(_report_select(caps).where(Report.id == report_id)).one()
        signed_url = storage.create_signed_url(report.image_path)
        return to_report_detail(report, signed_url, caps=caps)
    except IntegrityError as exc:
        db.rollback()
        storage.delete_object(image_path)
        if "reports_issue_type_check" in str(exc):
            raise AppError(
                "SCHEMA_MIGRATION_REQUIRED",
                "Database migration 003_priority1_categories_and_area.sql must be applied to store new issue categories.",
                status.HTTP_409_CONFLICT,
            ) from exc
        raise
    except Exception:
        db.rollback()
        storage.delete_object(image_path)
        raise


def list_my_reports(
    db: Session,
    storage: StorageService,
    *,
    user_id: uuid.UUID,
    status_filter: str | None = None,
    issue_type: str | None = None,
    search: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> MyReportsResponse:
    caps = _schema_caps(db)
    base = _report_select(caps).where(Report.user_id == user_id)
    if status_filter:
        if status_filter in ("pending", "submitted"):
            base = base.where(Report.status.in_(("pending", "submitted")))
        else:
            base = base.where(Report.status == status_filter)
    if issue_type:
        base = base.where(Report.issue_type == issue_type)
    if search and search.strip():
        pattern = f"%{escape_like(search.strip())}%"
        if caps.has_area_name:
            base = base.where(
                or_(
                    Report.description.ilike(pattern, escape="\\"),
                    Report.area_name.ilike(pattern, escape="\\"),
                )
            )
        else:
            base = base.where(Report.description.ilike(pattern, escape="\\"))

    total = (
        db.scalar(
            select(func.count()).select_from(
                base.with_only_columns(Report.id).order_by(None).subquery()
            )
        )
        or 0
    )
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
        pending=counts.get("pending", 0) + counts.get("submitted", 0),
        under_review=counts.get("under_review", 0),
        verified=counts.get("verified", 0),
        in_progress=counts.get("in_progress", 0),
        resolved=counts.get("resolved", 0),
        rejected=counts.get("rejected", 0),
    )

    all_paths: list[str | None] = [r.image_path for r in rows]
    if caps.has_resolution_fields:
        all_paths.extend(r.resolution_image_path for r in rows)
    signed_map = _batch_sign_urls(storage, all_paths)
    ver_counts, viewer_set = _fetch_verification_stats(
        db, [r.id for r in rows], viewer_id=user_id, caps=caps
    )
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
            viewer_verified=(r.id in viewer_set),
        )
        for r in rows
    ]
    return MyReportsResponse(items=items, total=int(total), page=page, page_size=page_size, summary=summary)


def get_report_for_actor(
    db: Session,
    storage: StorageService,
    *,
    report_id: uuid.UUID,
    actor_id: uuid.UUID,
    actor_role: str,
) -> ReportDetail:
    caps = _schema_caps(db)
    report = db.scalars(_report_select(caps).where(Report.id == report_id)).first()
    if report is None:
        raise AppError("NOT_FOUND", "Report not found.", status.HTTP_404_NOT_FOUND)
    if actor_role != "admin" and report.user_id != actor_id:
        raise AppError("FORBIDDEN", "You do not have access to this report.", status.HTTP_403_FORBIDDEN)

    res_path = report.resolution_image_path if caps.has_resolution_fields else None
    signed_map = _batch_sign_urls(storage, [report.image_path, res_path])
    history = fetch_report_history(
        db,
        report.id,
        caps=caps,
        include_moderator_ids=(actor_role == "admin"),
    )
    ver_counts, viewer_set = _fetch_verification_stats(
        db, [report.id], viewer_id=actor_id, caps=caps
    )
    return to_report_detail(
        report,
        signed_map.get(report.image_path),
        resolution_signed_url=signed_map.get(res_path) if res_path else None,
        caps=caps,
        status_history=history,
        verification_count=ver_counts.get(report.id, 0),
        viewer_verified=(report.id in viewer_set),
    )


def get_report_history_for_actor(
    db: Session,
    *,
    report_id: uuid.UUID,
    actor_id: uuid.UUID,
    actor_role: str,
) -> list[StatusHistoryItem]:
    caps = _schema_caps(db)
    report = db.scalars(_report_select(caps).where(Report.id == report_id)).first()
    if report is None:
        raise AppError("NOT_FOUND", "Report not found.", status.HTTP_404_NOT_FOUND)
    if actor_role != "admin" and report.user_id != actor_id:
        raise AppError("FORBIDDEN", "You do not have access to this report.", status.HTTP_403_FORBIDDEN)
    return fetch_report_history(
        db,
        report.id,
        caps=caps,
        include_moderator_ids=(actor_role == "admin"),
    )


def update_pending_report(
    db: Session,
    storage: StorageService,
    *,
    report_id: uuid.UUID,
    actor_id: uuid.UUID,
    patch: ReportUpdateRequest,
) -> ReportDetail:
    caps = _schema_caps(db)
    report = db.scalars(_report_select(caps).where(Report.id == report_id)).first()
    if report is None:
        raise AppError("NOT_FOUND", "Report not found.", status.HTTP_404_NOT_FOUND)
    if report.user_id != actor_id:
        raise AppError("FORBIDDEN", "Only the report owner can edit this report.", status.HTTP_403_FORBIDDEN)
    if report.status not in ("pending", "submitted"):
        raise AppError(
            "REPORT_LOCKED",
            "Only newly submitted reports can be edited by citizens.",
            status.HTTP_409_CONFLICT,
        )

    if patch.description is not None:
        report.description = patch.description.strip()
    if caps.has_area_name and patch.area_name is not None:
        report.area_name = patch.area_name.strip() or None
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
    return to_report_detail(report, storage.create_signed_url(report.image_path), caps=caps)


def check_duplicate_reports(
    db: Session,
    *,
    issue_type: IssueType,
    latitude: float,
    longitude: float,
    radius_meters: int = 150,
) -> DuplicateCheckResponse:
    """Find public-visible same-category reports within radius_meters (zero PII; aggregate pending count only)."""
    caps = _schema_caps(db)
    radius_km = radius_meters / 1000.0
    lat_delta = radius_km / 111.0
    cos_lat = max(0.1, abs(math.cos(math.radians(latitude))))
    lng_delta = radius_km / (111.0 * cos_lat)

    public_query = (
        _report_select(caps)
        .where(
            Report.issue_type == issue_type,
            Report.status.in_(PUBLIC_VISIBLE_STATUSES),
            Report.latitude.between(latitude - lat_delta, latitude + lat_delta),
            Report.longitude.between(longitude - lng_delta, longitude + lng_delta),
        )
        .order_by(Report.created_at.desc())
        .limit(100)
    )
    candidates = db.scalars(public_query).all()
    matches: list[tuple[Report, int]] = []
    for r in candidates:
        dist_m = int(round(haversine_km(latitude, longitude, r.latitude, r.longitude) * 1000.0))
        if dist_m <= radius_meters:
            matches.append((r, dist_m))

    matches.sort(key=lambda pair: pair[1])
    out = [
        DuplicateReportMatch(
            id=r.id,
            issue_type=r.issue_type,  # type: ignore[arg-type]
            status=r.status,  # type: ignore[arg-type]
            severity=r.severity,  # type: ignore[arg-type]
            area_name=r.area_name if caps.has_area_name else None,
            description_excerpt=scrub_pii(r.description)[:120],
            distance_meters=dist_m,
            created_at=r.created_at,
        )
        for r, dist_m in matches[:5]
    ]

    pending_rows = db.execute(
        select(Report.latitude, Report.longitude).where(
            Report.issue_type == issue_type,
            Report.status.in_(("pending", "submitted", "under_review")),
            Report.latitude.between(latitude - lat_delta, latitude + lat_delta),
            Report.longitude.between(longitude - lng_delta, longitude + lng_delta),
        )
    ).all()
    pending_nearby_count = sum(
        1
        for p_lat, p_lng in pending_rows
        if int(round(haversine_km(latitude, longitude, p_lat, p_lng) * 1000.0)) <= radius_meters
    )

    return DuplicateCheckResponse(
        matches=out,
        pending_nearby_count=pending_nearby_count,
        radius_meters=radius_meters,
    )


def verify_public_report(
    db: Session,
    *,
    report_id: uuid.UUID,
    user_id: uuid.UUID,
) -> CommunityVerificationResponse:
    caps = _schema_caps(db)
    if not caps.has_verifications:
        raise AppError(
            "SCHEMA_MIGRATION_REQUIRED",
            "Database migration 005_priority3_intelligence_and_notifications.sql must be applied.",
            status.HTTP_409_CONFLICT,
        )

    report = db.scalars(_report_select(caps).where(Report.id == report_id)).first()
    if report is None:
        raise AppError("NOT_FOUND", "Report not found.", status.HTTP_404_NOT_FOUND)
    if report.status not in PUBLIC_VERIFIABLE_STATUSES:
        raise AppError(
            "REPORT_NOT_VERIFIABLE",
            "Only active verified or in-progress public hazards can receive community confirmations.",
            status.HTTP_409_CONFLICT,
        )

    existing = db.scalar(
        select(ReportVerification.id).where(
            ReportVerification.report_id == report_id,
            ReportVerification.user_id == user_id,
        )
    )
    if existing is not None:
        raise AppError(
            "ALREADY_VERIFIED",
            "You have already confirmed this hazard report.",
            status.HTTP_409_CONFLICT,
        )

    db.add(ReportVerification(report_id=report_id, user_id=user_id))
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise AppError(
            "ALREADY_VERIFIED",
            "You have already confirmed this hazard report.",
            status.HTTP_409_CONFLICT,
        ) from exc

    cnt = (
        db.scalar(
            select(func.count(ReportVerification.id)).where(ReportVerification.report_id == report_id)
        )
        or 0
    )
    return CommunityVerificationResponse(
        report_id=report_id,
        verification_count=int(cnt),
        viewer_verified=True,
    )


def unverify_public_report(
    db: Session,
    *,
    report_id: uuid.UUID,
    user_id: uuid.UUID,
) -> CommunityVerificationResponse:
    caps = _schema_caps(db)
    if not caps.has_verifications:
        raise AppError(
            "SCHEMA_MIGRATION_REQUIRED",
            "Database migration 005_priority3_intelligence_and_notifications.sql must be applied.",
            status.HTTP_409_CONFLICT,
        )

    report = db.scalars(_report_select(caps).where(Report.id == report_id)).first()
    if report is None:
        raise AppError("NOT_FOUND", "Report not found.", status.HTTP_404_NOT_FOUND)

    existing = db.scalars(
        select(ReportVerification).where(
            ReportVerification.report_id == report_id,
            ReportVerification.user_id == user_id,
        )
    ).first()
    if existing is not None:
        db.delete(existing)
        db.commit()

    cnt = (
        db.scalar(
            select(func.count(ReportVerification.id)).where(ReportVerification.report_id == report_id)
        )
        or 0
    )
    return CommunityVerificationResponse(
        report_id=report_id,
        verification_count=int(cnt),
        viewer_verified=False,
    )


def get_area_health(db: Session) -> AreaHealthResponse:
    """Aggregate public approved hazard counts per area with transparent methodology."""
    caps = _schema_caps(db)
    methodology = (
        "Counts moderator-approved public hazards (verified, in_progress, resolved) grouped by reported area_name. "
        "Healthy: 0 active high-severity hazards and resolution >= 70% (or <= 1 active issue); "
        "Watch: active issues without critical backlog; Needs Attention: >= 2 high-severity active hazards or >= 5 active issues."
    )
    disclaimer = (
        "Indicative summary based solely on approved MetroLens community reports; not an official municipal infrastructure rating."
    )
    if not caps.has_area_name:
        return AreaHealthResponse(items=[], methodology=methodology, disclaimer=disclaimer)

    area_expr = func.coalesce(func.nullif(func.trim(Report.area_name), ""), "Unspecified Area")
    active_case = case((Report.status.in_(("verified", "in_progress")), 1), else_=0)
    resolved_case = case((Report.status == "resolved", 1), else_=0)
    high_active_case = case(
        (Report.status.in_(("verified", "in_progress")) & (Report.severity == "high"), 1),
        else_=0,
    )

    rows = db.execute(
        select(
            area_expr.label("area"),
            func.count(Report.id).label("total"),
            func.coalesce(func.sum(active_case), 0).label("active"),
            func.coalesce(func.sum(resolved_case), 0).label("resolved"),
            func.coalesce(func.sum(high_active_case), 0).label("high_active"),
        )
        .where(Report.status.in_(PUBLIC_VISIBLE_STATUSES))
        .group_by(area_expr)
        .order_by(func.count(Report.id).desc())
        .limit(12)
    ).all()

    items: list[AreaHealthItem] = []
    for area_name, total_cnt, active_cnt, resolved_cnt, high_active_cnt in rows:
        tot = int(total_cnt or 0)
        act = int(active_cnt or 0)
        res = int(resolved_cnt or 0)
        high_act = int(high_active_cnt or 0)
        rate = int(round((res / tot) * 100)) if tot > 0 else 0

        if high_act >= 2 or act >= 5:
            label = "Needs Attention"
        elif act <= 1 and high_act == 0 and (rate >= 70 or act == 0):
            label = "Healthy"
        else:
            label = "Watch"

        items.append(
            AreaHealthItem(
                area_name=str(area_name),
                total_approved=tot,
                active_issues=act,
                resolved_issues=res,
                high_severity_active=high_act,
                resolution_rate_pct=rate,
                health_label=label,  # type: ignore[arg-type]
            )
        )

    return AreaHealthResponse(items=items, methodology=methodology, disclaimer=disclaimer)


def list_public_reports(
    db: Session,
    *,
    viewer_id: uuid.UUID | None = None,
    issue_type: str | None = None,
    status_filter: str | None = None,
    severity: str | None = None,
    search: str | None = None,
    lat: float | None = None,
    lng: float | None = None,
    radius_km: float = 10.0,
    min_lat: float | None = None,
    max_lat: float | None = None,
    min_lng: float | None = None,
    max_lng: float | None = None,
    page: int = 1,
    page_size: int = 50,
) -> PublicReportsResponse:
    """Return ONLY approved public reports with zero PII or private storage paths."""
    caps = _schema_caps(db)
    allowed_statuses = (status_filter,) if status_filter in PUBLIC_VISIBLE_STATUSES else PUBLIC_VISIBLE_STATUSES
    query = _report_select(caps).where(Report.status.in_(allowed_statuses))

    if issue_type:
        query = query.where(Report.issue_type == issue_type)
    if severity:
        query = query.where(Report.severity == severity)
    if search and search.strip():
        pattern = f"%{escape_like(search.strip())}%"
        if caps.has_area_name:
            query = query.where(
                or_(
                    Report.description.ilike(pattern, escape="\\"),
                    Report.area_name.ilike(pattern, escape="\\"),
                )
            )
        else:
            query = query.where(Report.description.ilike(pattern, escape="\\"))

    if lat is not None and lng is not None:
        lat_delta = radius_km / 111.0
        cos_lat = max(0.1, abs(math.cos(math.radians(lat))))
        lng_delta = radius_km / (111.0 * cos_lat)
        query = query.where(
            Report.latitude.between(lat - lat_delta, lat + lat_delta),
            Report.longitude.between(lng - lng_delta, lng + lng_delta),
        )
        approx_dist_sq = (
            (Report.latitude - lat) * (Report.latitude - lat)
            + ((Report.longitude - lng) * cos_lat) * ((Report.longitude - lng) * cos_lat)
        )
        candidates = db.scalars(query.order_by(approx_dist_sq.asc(), Report.created_at.desc()).limit(500)).all()
        nearby: list[tuple[Report, float]] = []
        for r in candidates:
            dist = haversine_km(lat, lng, r.latitude, r.longitude)
            if dist <= radius_km:
                nearby.append((r, round(dist, 2)))
        nearby.sort(key=lambda pair: pair[1])
        total = len(nearby)
        offset = (page - 1) * page_size
        page_rows = nearby[offset : offset + page_size]
        ver_counts, viewer_set = _fetch_verification_stats(
            db, [r.id for r, _ in page_rows], viewer_id=viewer_id, caps=caps
        )
        items = [
            PublicReportItem(
                id=r.id,
                issue_type=r.issue_type,  # type: ignore[arg-type]
                description=scrub_pii(r.description),
                area_name=r.area_name if caps.has_area_name else None,
                latitude=r.latitude,
                longitude=r.longitude,
                distance_km=dist,
                ai_detected=r.ai_detected,
                ai_confidence=r.ai_confidence,
                severity=r.severity,  # type: ignore[arg-type]
                severity_source=r.severity_source,  # type: ignore[arg-type]
                status=r.status,  # type: ignore[arg-type]
                verification_count=ver_counts.get(r.id, 0),
                viewer_verified=(r.id in viewer_set),
                priority=_priority_info(r, ver_counts.get(r.id, 0)),
                jurisdiction=_jurisdiction_info(r.latitude, r.longitude),
                assigned_department=_department_info(r.issue_type),
                created_at=r.created_at,
                updated_at=r.updated_at,
            )
            for r, dist in page_rows
        ]
        return PublicReportsResponse(items=items, total=total, page=page, page_size=page_size)

    if min_lat is not None:
        query = query.where(Report.latitude >= min_lat)
    if max_lat is not None:
        query = query.where(Report.latitude <= max_lat)
    if min_lng is not None:
        query = query.where(Report.longitude >= min_lng)
    if max_lng is not None:
        query = query.where(Report.longitude <= max_lng)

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

    ver_counts, viewer_set = _fetch_verification_stats(
        db, [r.id for r in rows], viewer_id=viewer_id, caps=caps
    )
    items = [
        PublicReportItem(
            id=r.id,
            issue_type=r.issue_type,  # type: ignore[arg-type]
            description=scrub_pii(r.description),
            area_name=r.area_name if caps.has_area_name else None,
            latitude=r.latitude,
            longitude=r.longitude,
            distance_km=None,
            ai_detected=r.ai_detected,
            ai_confidence=r.ai_confidence,
            severity=r.severity,  # type: ignore[arg-type]
            severity_source=r.severity_source,  # type: ignore[arg-type]
            status=r.status,  # type: ignore[arg-type]
            verification_count=ver_counts.get(r.id, 0),
            viewer_verified=(r.id in viewer_set),
            priority=_priority_info(r, ver_counts.get(r.id, 0)),
            jurisdiction=_jurisdiction_info(r.latitude, r.longitude),
            assigned_department=_department_info(r.issue_type),
            created_at=r.created_at,
            updated_at=r.updated_at,
        )
        for r in rows
    ]
    return PublicReportsResponse(items=items, total=int(total), page=page, page_size=page_size)


def get_public_report_by_id(
    db: Session,
    *,
    report_id: uuid.UUID,
    viewer_id: uuid.UUID | None = None,
) -> PublicReportItem:
    """Return a single public-visible report with zero PII or private storage paths."""
    caps = _schema_caps(db)
    report = db.scalars(
        _report_select(caps).where(
            Report.id == report_id,
            Report.status.in_(PUBLIC_VISIBLE_STATUSES),
        )
    ).first()
    if report is None:
        raise AppError("NOT_FOUND", "Public report not found.", status.HTTP_404_NOT_FOUND)
    ver_counts, viewer_set = _fetch_verification_stats(
        db, [report.id], viewer_id=viewer_id, caps=caps
    )
    return PublicReportItem(
        id=report.id,
        issue_type=report.issue_type,  # type: ignore[arg-type]
        description=scrub_pii(report.description),
        area_name=report.area_name if caps.has_area_name else None,
        latitude=report.latitude,
        longitude=report.longitude,
        distance_km=None,
        ai_detected=report.ai_detected,
        ai_confidence=report.ai_confidence,
        severity=report.severity,  # type: ignore[arg-type]
        severity_source=report.severity_source,  # type: ignore[arg-type]
        status=report.status,  # type: ignore[arg-type]
        verification_count=ver_counts.get(report.id, 0),
        viewer_verified=(report.id in viewer_set),
        priority=_priority_info(report, ver_counts.get(report.id, 0)),
        jurisdiction=_jurisdiction_info(report.latitude, report.longitude),
        assigned_department=_department_info(report.issue_type),
        created_at=report.created_at,
        updated_at=report.updated_at,
    )


def get_public_stats(db: Session) -> PublicStatsResponse:
    """Aggregate public-visible report counts only (never pending/rejected volume)."""
    row = db.execute(
        select(
            func.count(Report.id),
            func.coalesce(func.sum(case((Report.status.in_(("verified", "in_progress")), 1), else_=0)), 0),
            func.coalesce(func.sum(case((Report.status == "resolved", 1), else_=0)), 0),
        ).where(Report.status.in_(PUBLIC_VISIBLE_STATUSES))
    ).one()
    return PublicStatsResponse(
        total_reports=int(row[0] or 0),
        verified_reports=int(row[1] or 0),
        resolved_reports=int(row[2] or 0),
    )
