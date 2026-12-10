"""Deterministic civic contribution scoring for citizen recognition.

Points are computed from real, server-side rows: reports the citizen submitted and
community confirmations they contributed to *other* people's reports. Nothing is
stored, so there is no migration and no way to inflate points from the client.
"""

from __future__ import annotations

import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.models import Report, ReportVerification
from app.schemas.contributions import (
    ContributionBadge,
    ContributionBreakdownItem,
    ContributionLevel,
    ContributionSummary,
)
from app.services.reports import PUBLIC_VISIBLE_STATUSES, _schema_caps

SUBMIT_POINTS = 10
VERIFIED_POINTS = 25
CONFIRMATION_POINTS = 5

# (code, label_en, label_bn, min_points)
LEVEL_THRESHOLDS: tuple[tuple[str, str, str, int], ...] = (
    ("new_voice", "New Voice", "নতুন কণ্ঠ", 0),
    ("street_scout", "Street Scout", "পথ-পর্যবেক্ষক", 50),
    ("ward_guardian", "Ward Guardian", "ওয়ার্ড অভিভাবক", 150),
    ("civic_champion", "Civic Champion", "নাগরিক চ্যাম্পিয়ন", 400),
    ("city_keeper", "City Keeper", "নগর রক্ষক", 800),
)

DISCLAIMER_EN = (
    "Points are recognition for real platform activity, computed from your own reports and "
    "confirmations. They are not a reward, public ranking, or government recognition."
)
DISCLAIMER_BN = (
    "পয়েন্ট হলো আপনার নিজের রিপোর্ট ও কমিউনিটি কনফার্মেশনের ভিত্তিতে বাস্তব কার্যক্রমের স্বীকৃতি। "
    "এগুলো কোনো পুরস্কার, পাবলিক র‍্যাংকিং বা সরকারি স্বীকৃতি নয়।"
)


def _level_for(points: int) -> tuple[ContributionLevel, ContributionLevel | None, int | None, int]:
    """Return current level, next level, points remaining, and progress percent."""
    current = ContributionLevel(
        code=LEVEL_THRESHOLDS[0][0],
        label_en=LEVEL_THRESHOLDS[0][1],
        label_bn=LEVEL_THRESHOLDS[0][2],
        min_points=LEVEL_THRESHOLDS[0][3],
    )
    next_level: ContributionLevel | None = None
    for code, label_en, label_bn, min_points in LEVEL_THRESHOLDS:
        if points >= min_points:
            current = ContributionLevel(
                code=code, label_en=label_en, label_bn=label_bn, min_points=min_points
            )
        else:
            next_level = ContributionLevel(
                code=code, label_en=label_en, label_bn=label_bn, min_points=min_points
            )
            break

    if next_level is None:
        return current, None, None, 100

    span = next_level.min_points - current.min_points
    gained = points - current.min_points
    progress = int(round(max(0.0, min(1.0, gained / span if span > 0 else 1.0)) * 100))
    return current, next_level, max(0, next_level.min_points - points), progress


def _badges(submitted: int, verified: int, resolved: int, confirmations: int) -> list[ContributionBadge]:
    return [
        ContributionBadge(
            code="first_report",
            label_en="First Record",
            label_bn="প্রথম রেকর্ড",
            description_en="Submit your first civic hazard report.",
            description_bn="প্রথম নাগরিক সমস্যা রিপোর্ট জমা দিন।",
            earned=submitted >= 1,
        ),
        ContributionBadge(
            code="five_reports",
            label_en="Neighborhood Regular",
            label_bn="এলাকার নিয়মিত",
            description_en="Submit five hazard reports.",
            description_bn="পাঁচটি সমস্যা রিপোর্ট জমা দিন।",
            earned=submitted >= 5,
        ),
        ContributionBadge(
            code="verified_three",
            label_en="Trusted Eye",
            label_bn="বিশ্বস্ত চোখ",
            description_en="Get three reports moderator-verified.",
            description_bn="তিনটি রিপোর্ট মডারেটর-যাচাইকৃত করুন।",
            earned=verified >= 3,
        ),
        ContributionBadge(
            code="resolved_one",
            label_en="Fixed It",
            label_bn="সমাধান হয়েছে",
            description_en="Have one of your reports marked resolved.",
            description_bn="আপনার একটি রিপোর্ট সমাধান হিসেবে চিহ্নিত হোক।",
            earned=resolved >= 1,
        ),
        ContributionBadge(
            code="ten_confirmations",
            label_en="Community Backbone",
            label_bn="কমিউনিটির ভরসা",
            description_en="Confirm ten hazards reported by other citizens.",
            description_bn="অন্য নাগরিকের দশটি সমস্যা কনফার্ম করুন।",
            earned=confirmations >= 10,
        ),
    ]


def compute_contribution(
    *,
    submitted: int,
    verified: int,
    resolved: int,
    confirmations: int,
) -> ContributionSummary:
    """Pure scoring function, easy to unit test without a database."""
    submitted = max(0, submitted)
    verified = max(0, verified)
    resolved = max(0, resolved)
    confirmations = max(0, confirmations)

    points = (
        submitted * SUBMIT_POINTS
        + verified * VERIFIED_POINTS
        + confirmations * CONFIRMATION_POINTS
    )
    level, next_level, points_to_next, progress = _level_for(points)

    return ContributionSummary(
        points=points,
        level=level,
        next_level=next_level,
        points_to_next_level=points_to_next,
        progress_pct=progress,
        breakdown=[
            ContributionBreakdownItem(
                key="submitted",
                label_en="Hazard reports submitted",
                label_bn="জমা দেওয়া সমস্যা রিপোর্ট",
                count=submitted,
                points_each=SUBMIT_POINTS,
                points=submitted * SUBMIT_POINTS,
            ),
            ContributionBreakdownItem(
                key="verified",
                label_en="Reports verified or actioned",
                label_bn="যাচাই বা পদক্ষেপ নেওয়া রিপোর্ট",
                count=verified,
                points_each=VERIFIED_POINTS,
                points=verified * VERIFIED_POINTS,
            ),
            ContributionBreakdownItem(
                key="confirmations",
                label_en="Community confirmations",
                label_bn="কমিউনিটি কনফার্মেশন",
                count=confirmations,
                points_each=CONFIRMATION_POINTS,
                points=confirmations * CONFIRMATION_POINTS,
            ),
        ],
        badges=_badges(submitted, verified, resolved, confirmations),
        award_rules={
            "submitted": SUBMIT_POINTS,
            "verified": VERIFIED_POINTS,
            "confirmation": CONFIRMATION_POINTS,
        },
        disclaimer_en=DISCLAIMER_EN,
        disclaimer_bn=DISCLAIMER_BN,
    )


def get_contribution_summary(db: Session, *, user_id: uuid.UUID) -> ContributionSummary:
    """Aggregate the citizen's real activity and score it."""
    caps = _schema_caps(db)

    submitted = int(
        db.scalar(
            select(func.count(Report.id)).where(
                Report.user_id == user_id,
                Report.status != "rejected",
            )
        )
        or 0
    )
    verified = int(
        db.scalar(
            select(func.count(Report.id)).where(
                Report.user_id == user_id,
                Report.status.in_(PUBLIC_VISIBLE_STATUSES),
            )
        )
        or 0
    )
    resolved = int(
        db.scalar(
            select(func.count(Report.id)).where(
                Report.user_id == user_id,
                Report.status == "resolved",
            )
        )
        or 0
    )

    # Only confirmations on *other* citizens' reports count, so self-verification
    # cannot be used to farm points.
    confirmations = 0
    if caps.has_verifications:
        confirmations = int(
            db.scalar(
                select(func.count(ReportVerification.id))
                .join(Report, Report.id == ReportVerification.report_id)
                .where(
                    ReportVerification.user_id == user_id,
                    Report.user_id != user_id,
                )
            )
            or 0
        )

    return compute_contribution(
        submitted=submitted,
        verified=verified,
        resolved=resolved,
        confirmations=confirmations,
    )
