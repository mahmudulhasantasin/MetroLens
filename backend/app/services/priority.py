"""Transparent rule-based priority scoring (strictly deterministic, not AI)."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Literal

PriorityLevel = Literal["low", "medium", "high", "critical"]

SEVERITY_POINTS: dict[str, int] = {
    "high": 45,
    "medium": 25,
    "low": 10,
}

CATEGORY_POINTS: dict[str, int] = {
    "pothole": 15,
    "waterlogging": 15,
    "broken_streetlight": 15,
    "damaged_sidewalk": 10,
    "road_sign_damage": 10,
    "garbage": 5,
    "other": 5,
}


@dataclass(frozen=True)
class PriorityAssessment:
    score: int
    level: PriorityLevel
    source: Literal["rule_based"]
    reasons: list[str]


def compute_rule_based_priority(
    *,
    severity: str,
    issue_type: str,
    created_at: datetime,
    verification_count: int = 0,
    status: str = "submitted",
    now: datetime | None = None,
) -> PriorityAssessment:
    """Compute an explainable 0-100 rule-based priority score from severity, category, age, and confirmations."""
    ref_now = now or datetime.now(timezone.utc)
    created_utc = created_at if created_at.tzinfo is not None else created_at.replace(tzinfo=timezone.utc)

    reasons: list[str] = []
    sev_pts = SEVERITY_POINTS.get(severity, 10)
    reasons.append(f"{severity.capitalize()} severity (+{sev_pts})")

    cat_pts = CATEGORY_POINTS.get(issue_type, 5)
    cat_label = issue_type.replace("_", " ")
    reasons.append(f"Category factor: {cat_label} (+{cat_pts})")

    age_pts = 0
    if status not in ("resolved", "rejected"):
        days_open = max(0, (ref_now - created_utc).days)
        age_pts = min(20, days_open * 2)
        if age_pts > 0:
            reasons.append(f"Open {days_open} day(s) (+{age_pts})")

    ver_pts = min(20, max(0, verification_count) * 5)
    if ver_pts > 0:
        reasons.append(f"{verification_count} community confirmation(s) (+{ver_pts})")

    total = min(100, sev_pts + cat_pts + age_pts + ver_pts)
    if total >= 75:
        level: PriorityLevel = "critical"
    elif total >= 50:
        level = "high"
    elif total >= 25:
        level = "medium"
    else:
        level = "low"

    return PriorityAssessment(
        score=total,
        level=level,
        source="rule_based",
        reasons=reasons,
    )
