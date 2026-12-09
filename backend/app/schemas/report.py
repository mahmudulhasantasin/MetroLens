"""Citizen and public report schemas."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.detection import DetectionItem

IssueType = Literal[
    "pothole",
    "waterlogging",
    "garbage",
    "broken_streetlight",
    "damaged_sidewalk",
    "road_sign_damage",
    "other",
]
LocationSource = Literal["gps", "manual"]
SeverityLevel = Literal["low", "medium", "high"]
SeveritySource = Literal["heuristic_bbox", "user_provided", "admin_verified"]
ReportStatus = Literal[
    "pending",
    "submitted",
    "under_review",
    "verified",
    "in_progress",
    "resolved",
    "rejected",
]
PriorityLevel = Literal["low", "medium", "high", "critical"]


class PriorityInfo(BaseModel):
    score: int = Field(ge=0, le=100)
    level: PriorityLevel
    source: Literal["rule_based"] = "rule_based"
    reasons: list[str] = Field(default_factory=list)


class JurisdictionInfo(BaseModel):
    code: Literal["dncc", "dscc", "unknown"]
    label_en: str
    label_bn: str


class DepartmentInfo(BaseModel):
    code: str
    label_en: str
    label_bn: str
    source: Literal["rule_based"] = "rule_based"


class StatusHistoryItem(BaseModel):
    id: uuid.UUID
    previous_status: str
    new_status: str
    changed_by: uuid.UUID | None = None
    changed_by_label: str = "Moderator"
    reason: str | None = None
    created_at: datetime


class ReportUpdateRequest(BaseModel):
    description: str | None = Field(default=None, min_length=10, max_length=2000)
    area_name: str | None = Field(default=None, max_length=120)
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
    area_name: str | None = None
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
    resolution_image_url: str | None = None
    resolution_notes: str | None = None
    resolved_by: uuid.UUID | None = None
    resolved_at: datetime | None = None
    verification_count: int = 0
    viewer_verified: bool = False
    priority: PriorityInfo | None = None
    jurisdiction: JurisdictionInfo | None = None
    assigned_department: DepartmentInfo | None = None
    status_history: list[StatusHistoryItem] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class ReportSummaryCounts(BaseModel):
    total: int = 0
    pending: int = 0
    under_review: int = 0
    verified: int = 0
    in_progress: int = 0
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
    area_name: str | None = None
    latitude: float
    longitude: float
    distance_km: float | None = None
    ai_detected: bool
    ai_confidence: float | None = None
    severity: SeverityLevel
    severity_source: SeveritySource
    status: Literal["verified", "in_progress", "resolved"]
    verification_count: int = 0
    viewer_verified: bool = False
    priority: PriorityInfo | None = None
    jurisdiction: JurisdictionInfo | None = None
    assigned_department: DepartmentInfo | None = None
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


class DuplicateReportMatch(BaseModel):
    id: uuid.UUID
    issue_type: IssueType
    status: Literal["verified", "in_progress", "resolved"]
    severity: SeverityLevel
    area_name: str | None = None
    description_excerpt: str
    distance_meters: int
    created_at: datetime


class DuplicateCheckResponse(BaseModel):
    matches: list[DuplicateReportMatch] = Field(default_factory=list)
    pending_nearby_count: int = 0
    radius_meters: int


class CommunityVerificationResponse(BaseModel):
    report_id: uuid.UUID
    verification_count: int
    viewer_verified: bool


class AreaHealthItem(BaseModel):
    area_name: str
    total_approved: int
    active_issues: int
    resolved_issues: int
    high_severity_active: int
    resolution_rate_pct: int
    health_label: Literal["Healthy", "Watch", "Needs Attention"]


class AreaHealthResponse(BaseModel):
    items: list[AreaHealthItem] = Field(default_factory=list)
    methodology: str
    disclaimer: str
