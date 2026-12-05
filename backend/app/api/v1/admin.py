"""Admin moderation, resolution evidence, and analytics routes."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.security import AuthenticatedUser, require_admin
from app.db.session import get_db
from app.schemas.admin import AdminAnalyticsResponse, AdminReportsResponse, AdminStatusUpdateRequest
from app.schemas.report import ReportDetail, SeverityLevel
from app.services.admin import (
    attach_resolution_evidence,
    get_admin_analytics,
    list_admin_reports,
    transition_report_status,
)
from app.services.image_validator import read_and_validate_image
from app.services.storage import StorageService, get_storage_service

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/reports", response_model=AdminReportsResponse)
def admin_list_reports(
    status_filter: str | None = Query(default=None, alias="status"),
    issue_type: str | None = Query(default=None),
    severity: SeverityLevel | None = Query(default=None),
    ai_detected: bool | None = Query(default=None),
    search: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: AuthenticatedUser = Depends(require_admin),
    storage: StorageService = Depends(get_storage_service),
    db: Session = Depends(get_db),
) -> AdminReportsResponse:
    return list_admin_reports(
        db,
        storage,
        status_filter=status_filter,
        issue_type=issue_type,
        severity=severity,
        ai_detected=ai_detected,
        search=search,
        page=page,
        page_size=page_size,
    )


@router.patch("/reports/{report_id}/status", response_model=ReportDetail)
def admin_update_status(
    report_id: uuid.UUID,
    payload: AdminStatusUpdateRequest,
    admin: AuthenticatedUser = Depends(require_admin),
    storage: StorageService = Depends(get_storage_service),
    db: Session = Depends(get_db),
) -> ReportDetail:
    return transition_report_status(
        db,
        storage,
        report_id=report_id,
        admin_id=admin.user_id,
        payload=payload,
    )


@router.post("/reports/{report_id}/resolution-evidence", response_model=ReportDetail)
async def admin_upload_resolution_evidence(
    report_id: uuid.UUID,
    file: UploadFile = File(...),
    resolution_notes: str = Form(..., min_length=5, max_length=2000),
    mark_resolved: bool = Form(True),
    admin: AuthenticatedUser = Depends(require_admin),
    settings: Settings = Depends(get_settings),
    storage: StorageService = Depends(get_storage_service),
    db: Session = Depends(get_db),
) -> ReportDetail:
    validated = await read_and_validate_image(file, settings.max_upload_bytes)
    validated.rgb_image.close()
    return attach_resolution_evidence(
        db,
        storage,
        report_id=report_id,
        admin_id=admin.user_id,
        clean_image_bytes=validated.clean_bytes,
        image_ext=validated.extension,
        image_mime=validated.mime_type,
        resolution_notes=resolution_notes,
        mark_resolved=mark_resolved,
    )


@router.get("/analytics", response_model=AdminAnalyticsResponse)
def admin_analytics(
    _: AuthenticatedUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminAnalyticsResponse:
    return get_admin_analytics(db)
