"""Admin moderation and analytics schemas."""

from __future__ import annotations

from pydantic import BaseModel, Field

from app.schemas.report import ReportDetail, ReportStatus, SeverityLevel


class AdminStatusUpdateRequest(BaseModel):
    status: ReportStatus
    admin_notes: str | None = Field(default=None, max_length=2000)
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


class AdminAnalyticsResponse(BaseModel):
    reports_by_status: dict[str, int]
    reports_by_issue_type: dict[str, int]
    ai_metrics: AiAnalyticsMetrics
    daily_counts: list[DailyReportCount] = Field(default_factory=list)
