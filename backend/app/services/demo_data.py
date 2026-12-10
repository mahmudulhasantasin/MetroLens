"""Clearly labelled demo hazard records for walkthroughs.

These entries exist so a fresh deployment is not an empty map during a demo.
They are **not** real citizen submissions: every description starts with the
``[DEMO]`` marker and the seeding CLI records the same fact in ``admin_notes``.

Nothing here is imported by production request handlers; only the seeding CLI
and its unit tests use this module.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass

DEMO_MARKER = "[DEMO]"
# Stable namespace so re-seeding keeps the same record ids between runs.
DEMO_ID_NAMESPACE = uuid.UUID("2b1d9c4e-5f37-5c88-9a41-7d3f6b2e0c15")
DEMO_ADMIN_NAMESPACE = uuid.UUID("8d0c7a11-3b62-5d9f-a0e5-6c41b8f27d33")
DEMO_CITIZEN_NAMESPACE = uuid.UUID("c4f5a2d9-7e18-5b03-8f66-91a2d40c7b58")

DEMO_ADMIN_NAME = "MetroLens Demo Moderator (seed)"
DEMO_CITIZEN_NAME = "MetroLens Demo Contributor (seed)"
DEMO_CITIZEN_EMAIL = "demo.citizen@metrolens.app"
DEMO_ADMIN_EMAIL = "demo.admin@metrolens.app"
DEMO_IMAGE_PREFIX = "demo/placeholder"

PUBLIC_VISIBLE_STATUSES = frozenset({"verified", "in_progress", "resolved"})
ALLOWED_STATUSES = PUBLIC_VISIBLE_STATUSES | {"pending", "submitted", "under_review", "rejected"}
ALLOWED_ISSUE_TYPES = frozenset(
    {
        "pothole",
        "waterlogging",
        "garbage",
        "broken_streetlight",
        "damaged_sidewalk",
        "road_sign_damage",
        "other",
    }
)


@dataclass(frozen=True)
class DemoReport:
    """One scripted demo record with a fixed id derived from its slug."""

    slug: str
    issue_type: str
    description: str
    area_name: str
    latitude: float
    longitude: float
    severity: str
    status: str
    hours_ago: int

    @property
    def report_id(self) -> uuid.UUID:
        return uuid.uuid5(DEMO_ID_NAMESPACE, self.slug)

    @property
    def image_path(self) -> str:
        return f"{DEMO_IMAGE_PREFIX}/{self.slug}.jpg"

    @property
    def labelled_description(self) -> str:
        return f"{DEMO_MARKER} {self.description}"


def demo_admin_id() -> uuid.UUID:
    return uuid.uuid5(DEMO_ADMIN_NAMESPACE, "demo-admin")


def demo_citizen_id() -> uuid.UUID:
    return uuid.uuid5(DEMO_CITIZEN_NAMESPACE, "demo-citizen")


# Real Dhaka coordinates inside the OCHA COD-AB DNCC / DSCC polygons.
# No AI flags are set: these rows must never look like real model output.
DEMO_REPORTS: tuple[DemoReport, ...] = (
    DemoReport(
        slug="dncc-banani-11-road-cut",
        issue_type="pothole",
        description=(
            "Broken asphalt around a utility cut narrows the southbound lane near Banani 11."
        ),
        area_name="Banani",
        latitude=23.7937,
        longitude=90.4066,
        severity="high",
        status="verified",
        hours_ago=30,
    ),
    DemoReport(
        slug="dncc-uttara-sector-7-streetlight",
        issue_type="broken_streetlight",
        description=(
            "Footpath light has been out for three nights beside the Sector 7 park gate."
        ),
        area_name="Uttara",
        latitude=23.8759,
        longitude=90.3795,
        severity="medium",
        status="verified",
        hours_ago=52,
    ),
    DemoReport(
        slug="dncc-gulshan-2-waterlogging",
        issue_type="waterlogging",
        description=(
            "Standing water blocks the Gulshan 2 circle slip road for hours after rain."
        ),
        area_name="Gulshan",
        latitude=23.7925,
        longitude=90.4078,
        severity="high",
        status="in_progress",
        hours_ago=18,
    ),
    DemoReport(
        slug="dscc-dhanmondi-27-garbage",
        issue_type="garbage",
        description=(
            "Overflowing bin beside the Dhanmondi 27 market entrance is spilling onto the footpath."
        ),
        area_name="Dhanmondi",
        latitude=23.7465,
        longitude=90.3760,
        severity="medium",
        status="verified",
        hours_ago=40,
    ),
    DemoReport(
        slug="dscc-motijheel-bus-lane-pothole",
        issue_type="pothole",
        description=(
            "Deep pothole in the bus lane near Motijheel Shapla Chattar rattles every vehicle."
        ),
        area_name="Motijheel",
        latitude=23.7330,
        longitude=90.4170,
        severity="high",
        status="resolved",
        hours_ago=120,
    ),
    DemoReport(
        slug="dscc-lalbagh-road-debris",
        issue_type="damaged_sidewalk",
        description=(
            "Brick debris left across the walkway near Lalbagh Fort gate slows the morning traffic."
        ),
        area_name="Lalbagh",
        latitude=23.7225,
        longitude=90.3886,
        severity="low",
        status="pending",
        hours_ago=3,
    ),
)


def validate_demo_reports(entries: tuple[DemoReport, ...] = DEMO_REPORTS) -> list[str]:
    """Return human-readable problems; an empty list means the dataset is valid."""
    problems: list[str] = []
    seen: set[uuid.UUID] = set()
    for entry in entries:
        if not entry.description.strip():
            problems.append(f"{entry.slug}: empty description")
        if entry.issue_type not in ALLOWED_ISSUE_TYPES:
            problems.append(f"{entry.slug}: unknown issue_type {entry.issue_type!r}")
        if entry.status not in ALLOWED_STATUSES:
            problems.append(f"{entry.slug}: unknown status {entry.status!r}")
        if entry.severity not in {"low", "medium", "high"}:
            problems.append(f"{entry.slug}: unknown severity {entry.severity!r}")
        if not (-90.0 <= entry.latitude <= 90.0 and -180.0 <= entry.longitude <= 180.0):
            problems.append(f"{entry.slug}: coordinate out of range")
        if entry.report_id in seen:
            problems.append(f"{entry.slug}: duplicate deterministic id")
        seen.add(entry.report_id)
    return problems
