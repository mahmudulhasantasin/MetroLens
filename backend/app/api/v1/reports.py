"""Citizen, public map, and public stats report routes."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, File, Form, Query, Request, UploadFile, status
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.core.rate_limit import limiter
from app.core.security import AuthenticatedUser, get_current_user
from app.db.session import get_db
from app.schemas.report import (
    IssueType,
    LocationSource,
    MyReportsResponse,
    PublicReportsResponse,
    PublicStatsResponse,
    ReportDetail,
    ReportUpdateRequest,
    SeverityLevel,
    SeveritySource,
)
from app.services.image_validator import read_and_validate_image
from app.services.reports import (
    create_report,
    get_public_stats,
    get_report_for_actor,
    list_my_reports,
    list_public_reports,
    update_pending_report,
)
from app.services.storage import StorageService, get_storage_service

router = APIRouter(tags=["reports"])


@router.get("/public/stats", response_model=PublicStatsResponse)
def public_stats(db: Session = Depends(get_db)) -> PublicStatsResponse:
    return get_public_stats(db)


@router.post("/reports", response_model=ReportDetail, status_code=status.HTTP_201_CREATED)
@limiter.limit("10/minute")
async def submit_report(
    request: Request,
    file: UploadFile = File(...),
    issue_type: IssueType = Form(...),
    description: str = Form(..., min_length=10, max_length=2000),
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


@router.get("/reports/me", response_model=MyReportsResponse)
def get_my_reports(
    status_filter: str | None = Query(default=None, alias="status"),
    issue_type: str | None = Query(default=None),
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
        page=page,
        page_size=page_size,
    )


@router.get("/reports/public", response_model=PublicReportsResponse)
def get_public_reports(
    issue_type: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    min_lat: float | None = Query(default=None, ge=-90.0, le=90.0),
    max_lat: float | None = Query(default=None, ge=-90.0, le=90.0),
    min_lng: float | None = Query(default=None, ge=-180.0, le=180.0),
    max_lng: float | None = Query(default=None, ge=-180.0, le=180.0),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
) -> PublicReportsResponse:
    return list_public_reports(
        db,
        issue_type=issue_type,
        status_filter=status_filter,
        min_lat=min_lat,
        max_lat=max_lat,
        min_lng=min_lng,
        max_lng=max_lng,
        page=page,
        page_size=page_size,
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
