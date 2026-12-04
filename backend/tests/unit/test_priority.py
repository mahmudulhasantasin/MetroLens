"""Unit tests for transparent rule-based priority scoring."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from app.services.priority import compute_rule_based_priority


def test_rule_based_priority_thresholds_and_factors() -> None:
    now = datetime(2026, 6, 15, 12, 0, tzinfo=timezone.utc)

    low_item = compute_rule_based_priority(
        severity="low",
        issue_type="garbage",
        created_at=now,
        verification_count=0,
        status="submitted",
        now=now,
    )
    assert low_item.source == "rule_based"
    assert low_item.score == 15
    assert low_item.level == "low"
    assert any("Low severity" in r for r in low_item.reasons)

    medium_item = compute_rule_based_priority(
        severity="medium",
        issue_type="damaged_sidewalk",
        created_at=now - timedelta(days=2),
        verification_count=1,
        status="verified",
        now=now,
    )
    assert medium_item.score == 44  # 25 + 10 + 4 + 5
    assert medium_item.level == "medium"

    critical_item = compute_rule_based_priority(
        severity="high",
        issue_type="pothole",
        created_at=now - timedelta(days=30),
        verification_count=10,
        status="verified",
        now=now,
    )
    assert critical_item.score == 100  # 45 + 15 + 20(cap) + 20(cap)
    assert critical_item.level == "critical"
    assert critical_item.source == "rule_based"


def test_resolved_report_does_not_accrue_age_points() -> None:
    now = datetime(2026, 6, 15, 12, 0, tzinfo=timezone.utc)
    resolved_item = compute_rule_based_priority(
        severity="high",
        issue_type="pothole",
        created_at=now - timedelta(days=20),
        verification_count=0,
        status="resolved",
        now=now,
    )
    assert resolved_item.score == 60  # 45 + 15 + 0 age
    assert resolved_item.level == "high"
    assert not any("Open " in r for r in resolved_item.reasons)
