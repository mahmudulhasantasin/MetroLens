"""Unit tests for the deterministic civic contribution scoring."""

from __future__ import annotations

from app.services.contributions import (
    CONFIRMATION_POINTS,
    SUBMIT_POINTS,
    VERIFIED_POINTS,
    compute_contribution,
)


def test_empty_contribution_starts_at_zero_and_first_level() -> None:
    summary = compute_contribution(submitted=0, verified=0, resolved=0, confirmations=0)
    assert summary.points == 0
    assert summary.level.code == "new_voice"
    assert summary.next_level is not None
    assert summary.next_level.code == "street_scout"
    assert summary.progress_pct == 0
    assert all(badge.earned is False for badge in summary.badges)


def test_points_are_summed_from_transparent_breakdown() -> None:
    summary = compute_contribution(submitted=3, verified=2, resolved=1, confirmations=4)
    expected = 3 * SUBMIT_POINTS + 2 * VERIFIED_POINTS + 4 * CONFIRMATION_POINTS
    assert summary.points == expected
    assert sum(item.points for item in summary.breakdown) == expected
    assert [item.key for item in summary.breakdown] == ["submitted", "verified", "confirmations"]


def test_negative_inputs_are_clamped() -> None:
    summary = compute_contribution(submitted=-5, verified=-2, resolved=-1, confirmations=-3)
    assert summary.points == 0
    assert all(item.count == 0 for item in summary.breakdown)


def test_level_progression_and_progress_percentage() -> None:
    # 5 reports = 50 points -> exactly the Street Scout threshold.
    at_scout = compute_contribution(submitted=5, verified=0, resolved=0, confirmations=0)
    assert at_scout.points == 50
    assert at_scout.level.code == "street_scout"
    assert at_scout.next_level is not None
    assert at_scout.next_level.code == "ward_guardian"
    assert at_scout.progress_pct == 0

    halfway = compute_contribution(submitted=10, verified=0, resolved=0, confirmations=0)
    assert halfway.points == 100
    assert halfway.level.code == "street_scout"
    assert halfway.points_to_next_level == 50
    assert halfway.progress_pct == 50


def test_top_level_has_no_next_level() -> None:
    summary = compute_contribution(submitted=80, verified=40, resolved=20, confirmations=40)
    assert summary.points >= 800
    assert summary.level.code == "city_keeper"
    assert summary.next_level is None
    assert summary.points_to_next_level is None
    assert summary.progress_pct == 100


def test_badges_are_earned_from_real_counts() -> None:
    summary = compute_contribution(submitted=5, verified=3, resolved=1, confirmations=10)
    earned = {badge.code for badge in summary.badges if badge.earned}
    assert earned == {
        "first_report",
        "five_reports",
        "verified_three",
        "resolved_one",
        "ten_confirmations",
    }
