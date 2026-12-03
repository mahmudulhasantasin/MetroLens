"""Citizen and public report schemas."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.detection import DetectionItem

IssueType = Literal["pothole", "garbage", "waterlogging", "other"]
LocationSource = Literal["gps", "manual"]
SeverityLevel = Literal["low", "medium", "high"]
SeveritySource = Literal["heuristic_bbox", "user_provided", "admin_verified"]
ReportStatus = Literal["pending", "under_review", "verified", "resolved", "rejected"]


class ReportUpdateRequest(BaseModel):
    description: str | None = Field(default=None, min_length=10, max_length=2000)
    latitude: float | None = Field(default=None, ge=-90.0, le=90.0)
    longitude: float | None = Field(default=None, ge=-180.0, le=180.0)
    location_source: LocationSource | None = None
    severity: SeverityLevel | None = None


class ReportDetail(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    issue_type: IssueType
    description: str
    image_url: str | None = None
    latitude: float
    longitude: float
    location_source: LocationSource
    ai_detected: bool
    user_confirmed_ai: bool | None = None
    ai_confidence: float | None = None
    bounding_boxes: list[DetectionItem] = Field(default_factory=list)
    severity: SeverityLevel
    severity_source: SeveritySource
    status: ReportStatus
    admin_notes: str | None = None
    reviewed_by: uuid.UUID | None = None
    reviewed_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class ReportSummaryCounts(BaseModel):
    total: int = 0
    pending: int = 0
    under_review: int = 0
    verified: int = 0
    resolved: int = 0
    rejected: int = 0


class MyReportsResponse(BaseModel):
    items: list[ReportDetail]
    total: int
    page: int
    page_size: int
    summary: ReportSummaryCounts


class PublicReportItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    issue_type: IssueType
    description: str
    latitude: float
    longitude: float
    ai_detected: bool
    ai_confidence: float | None = None
    severity: SeverityLevel
    severity_source: SeveritySource
    status: Literal["verified", "resolved"]
    created_at: datetime
    updated_at: datetime


class PublicReportsResponse(BaseModel):
    items: list[PublicReportItem]
    total: int
    page: int
    page_size: int


class PublicStatsResponse(BaseModel):
    total_reports: int
    verified_reports: int
    resolved_reports: int
