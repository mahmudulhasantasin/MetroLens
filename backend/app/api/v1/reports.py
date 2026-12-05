"""Citizen, public map, intelligence, and public stats report routes."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, File, Form, Query, Request, UploadFile, status
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.core.rate_limit import limiter
from app.core.security import AuthenticatedUser, get_current_user, get_optional_user
from app.db.session import get_db
from app.schemas.report import (
    AreaHealthResponse,
    CommunityVerificationResponse,
    DuplicateCheckResponse,
    IssueType,
    LocationSource,
    MyReportsResponse,
    PublicReportItem,
    PublicReportsResponse,
    PublicStatsResponse,
    ReportDetail,
    ReportUpdateRequest,
    SeverityLevel,
    SeveritySource,
    StatusHistoryItem,
)
from app.services.image_validator import read_and_validate_image
from app.services.reports import (
    check_duplicate_reports,
    create_report,
    get_area_health,
    get_public_report_by_id,
    get_public_stats,
    get_report_for_actor,
    get_report_history_for_actor,
    list_my_reports,
    list_public_reports,
    unverify_public_report,
    update_pending_report,
    verify_public_report,
)
from app.services.storage import StorageService, get_storage_service

router = APIRouter(tags=["reports"])


@router.get("/public/stats", response_model=PublicStatsResponse)
def public_stats(db: Session = Depends(get_db)) -> PublicStatsResponse:
    return get_public_stats(db)


@router.get("/public/area-health", response_model=AreaHealthResponse)
@limiter.limit("30/minute")
def public_area_health(
    request: Request,
    db: Session = Depends(get_db),
) -> AreaHealthResponse:
    del request
    return get_area_health(db)


@router.post("/reports", response_model=ReportDetail, status_code=status.HTTP_201_CREATED)
@limiter.limit("10/minute")
async def submit_report(
    request: Request,
    file: UploadFile = File(...),
    issue_type: IssueType = Form(...),
    description: str = Form(..., min_length=10, max_length=2000),
    area_name: str | None = Form(None, max_length=120),
    latitude: float = Form(..., ge=-90.0, le=90.0),
    longitude: float = Form(..., ge=-180.0, le=180.0),
    location_source: LocationSource = Form("manual"),
    severity: SeverityLevel = Form("medium"),
    severity_source: SeveritySource = Form("user_provided"),
    detection_log_id: uuid.UUID | None = Form(None),
    user_confirmed_ai: bool | None = Form(None),
    user: AuthenticatedUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
    storage: StorageService = Depends(get_storage_service),
    db: Session = Depends(get_db),
) -> ReportDetail:
    del request
    if severity_source == "admin_verified":
        raise AppError(
            "INVALID_SEVERITY_SOURCE",
            "Citizens cannot assign admin_verified severity.",
            status.HTTP_400_BAD_REQUEST,
        )

    validated = await read_and_validate_image(file, settings.max_upload_bytes)
    validated.rgb_image.close()
    try:
        return create_report(
            db,
            storage,
            user_id=user.user_id,
            clean_image_bytes=validated.clean_bytes,
            image_ext=validated.extension,
            image_mime=validated.mime_type,
            issue_type=issue_type,
            description=description,
            area_name=area_name,
            latitude=latitude,
            longitude=longitude,
            location_source=location_source,
            severity=severity,
            severity_source=severity_source,
            detection_log_id=detection_log_id,
            user_confirmed_ai=user_confirmed_ai,
        )
    except ValidationError as exc:
        raise AppError("VALIDATION_ERROR", "Invalid report fields.", status.HTTP_422_UNPROCESSABLE_ENTITY) from exc


@router.get("/reports/check-duplicates", response_model=DuplicateCheckResponse)
@limiter.limit("30/minute")
def check_duplicates(
    request: Request,
    issue_type: IssueType = Query(...),
    lat: float = Query(..., ge=-90.0, le=90.0),
    lng: float = Query(..., ge=-180.0, le=180.0),
    radius_m: int = Query(default=150, ge=50, le=500),
    _: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DuplicateCheckResponse:
    del request
    return check_duplicate_reports(
        db,
        issue_type=issue_type,
        latitude=lat,
        longitude=lng,
        radius_meters=radius_m,
    )


@router.get("/reports/me", response_model=MyReportsResponse)
def get_my_reports(
    status_filter: str | None = Query(default=None, alias="status"),
    issue_type: str | None = Query(default=None),
    search: str | None = Query(default=None, max_length=120),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=50),
    user: AuthenticatedUser = Depends(get_current_user),
    storage: StorageService = Depends(get_storage_service),
    db: Session = Depends(get_db),
) -> MyReportsResponse:
    return list_my_reports(
        db,
        storage,
        user_id=user.user_id,
        status_filter=status_filter,
        issue_type=issue_type,
        search=search,
        page=page,
        page_size=page_size,
    )


@router.get("/reports/public", response_model=PublicReportsResponse)
def get_public_reports(
    issue_type: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    severity: SeverityLevel | None = Query(default=None),
    search: str | None = Query(default=None, max_length=120),
    lat: float | None = Query(default=None, ge=-90.0, le=90.0),
    lng: float | None = Query(default=None, ge=-180.0, le=180.0),
    radius_km: float = Query(default=10.0, gt=0.1, le=100.0),
    min_lat: float | None = Query(default=None, ge=-90.0, le=90.0),
    max_lat: float | None = Query(default=None, ge=-90.0, le=90.0),
    min_lng: float | None = Query(default=None, ge=-180.0, le=180.0),
    max_lng: float | None = Query(default=None, ge=-180.0, le=180.0),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
    viewer: AuthenticatedUser | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> PublicReportsResponse:
    if (lat is None) != (lng is None):
        raise AppError(
            "INVALID_COORDINATES",
            "Both lat and lng must be provided together for proximity filtering.",
            status.HTTP_400_BAD_REQUEST,
        )
    return list_public_reports(
        db,
        viewer_id=viewer.user_id if viewer else None,
        issue_type=issue_type,
        status_filter=status_filter,
        severity=severity,
        search=search,
        lat=lat,
        lng=lng,
        radius_km=radius_km,
        min_lat=min_lat,
        max_lat=max_lat,
        min_lng=min_lng,
        max_lng=max_lng,
        page=page,
        page_size=page_size,
    )


@router.get("/reports/public/{report_id}", response_model=PublicReportItem)
def get_single_public_report(
    report_id: uuid.UUID,
    viewer: AuthenticatedUser | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> PublicReportItem:
    return get_public_report_by_id(
        db,
        report_id=report_id,
        viewer_id=viewer.user_id if viewer else None,
    )


@router.get("/reports/{report_id}", response_model=ReportDetail)
def get_single_report(
    report_id: uuid.UUID,
    user: AuthenticatedUser = Depends(get_current_user),
    storage: StorageService = Depends(get_storage_service),
    db: Session = Depends(get_db),
) -> ReportDetail:
    return get_report_for_actor(
        db,
        storage,
        report_id=report_id,
        actor_id=user.user_id,
        actor_role=user.role,
    )


@router.get("/reports/{report_id}/history", response_model=list[StatusHistoryItem])
def get_single_report_history(
    report_id: uuid.UUID,
    user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[StatusHistoryItem]:
    return get_report_history_for_actor(
        db,
        report_id=report_id,
        actor_id=user.user_id,
        actor_role=user.role,
    )


@router.post("/reports/{report_id}/verify", response_model=CommunityVerificationResponse)
@limiter.limit("20/minute")
def confirm_public_report(
    request: Request,
    report_id: uuid.UUID,
    user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CommunityVerificationResponse:
    del request
    return verify_public_report(db, report_id=report_id, user_id=user.user_id)


@router.delete("/reports/{report_id}/verify", response_model=CommunityVerificationResponse)
@limiter.limit("20/minute")
def remove_public_report_confirmation(
    request: Request,
    report_id: uuid.UUID,
    user: AuthenticatedUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CommunityVerificationResponse:
    del request
    return unverify_public_report(db, report_id=report_id, user_id=user.user_id)


@router.patch("/reports/{report_id}", response_model=ReportDetail)
def patch_single_report(
    report_id: uuid.UUID,
    patch: ReportUpdateRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    storage: StorageService = Depends(get_storage_service),
    db: Session = Depends(get_db),
) -> ReportDetail:
    return update_pending_report(
        db,
        storage,
        report_id=report_id,
        actor_id=user.user_id,
        patch=patch,
    )
