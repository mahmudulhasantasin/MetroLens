"""Admin moderation and analytics schemas."""

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, Field

from app.schemas.report import IssueType, ReportDetail, ReportStatus, SeverityLevel


class AdminStatusUpdateRequest(BaseModel):
    status: ReportStatus
    admin_notes: str | None = Field(default=None, max_length=2000)
    reason: str | None = Field(default=None, max_length=2000)
    severity: SeverityLevel | None = None


class AdminReportsResponse(BaseModel):
    items: list[ReportDetail]
    total: int
    page: int
    page_size: int


class AiAnalyticsMetrics(BaseModel):
    total_inferences: int
    avg_inference_time_ms: float | None = None
    ai_detected_reports: int
    user_confirmed_ai_reports: int


class DailyReportCount(BaseModel):
    date: str
    count: int


class AreaDistributionItem(BaseModel):
    area_name: str
    total: int
    unresolved: int


class RecentActivityItem(BaseModel):
    id: uuid.UUID
    issue_type: IssueType
    status: ReportStatus
    severity: SeverityLevel
    area_name: str | None = None
    description: str
    updated_at: datetime


class AdminAnalyticsResponse(BaseModel):
    total_reports: int = 0
    reports_by_status: dict[str, int]
    reports_by_issue_type: dict[str, int]
    reports_by_severity: dict[str, int] = Field(default_factory=dict)
    area_distribution: list[AreaDistributionItem] = Field(default_factory=list)
    recent_activity: list[RecentActivityItem] = Field(default_factory=list)
    ai_metrics: AiAnalyticsMetrics
    daily_counts: list[DailyReportCount] = Field(default_factory=list)
