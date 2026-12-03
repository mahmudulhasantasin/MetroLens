"""Admin moderation and analytics routes."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.security import AuthenticatedUser, require_admin
from app.db.session import get_db
from app.schemas.admin import AdminAnalyticsResponse, AdminReportsResponse, AdminStatusUpdateRequest
from app.schemas.report import ReportDetail
from app.services.admin import get_admin_analytics, list_admin_reports, transition_report_status
from app.services.storage import StorageService, get_storage_service

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/reports", response_model=AdminReportsResponse)
def admin_list_reports(
    status_filter: str | None = Query(default=None, alias="status"),
    issue_type: str | None = Query(default=None),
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


@router.get("/analytics", response_model=AdminAnalyticsResponse)
def admin_analytics(
    _: AuthenticatedUser = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminAnalyticsResponse:
    return get_admin_analytics(db)
