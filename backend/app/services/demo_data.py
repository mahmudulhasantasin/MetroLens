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
    # --- DNCC (Dhaka North City Corporation) — 15 records ---
    DemoReport(
        slug="dncc-banani-11-road-cut",
        issue_type="pothole",
        description="Broken asphalt around a utility cut narrows the southbound lane near Banani 11.",
        area_name="Banani",
        latitude=23.7937,
        longitude=90.4066,
        severity="high",
        status="verified",
        hours_ago=30,
    ),
    DemoReport(
        slug="dncc-banani-kemal-ataturk-pothole",
        issue_type="pothole",
        description="Cluster of shallow potholes near the Banani Kemal Ataturk bus stop slows morning traffic.",
        area_name="Banani",
        latitude=23.7949,
        longitude=90.4043,
        severity="medium",
        status="verified",
        hours_ago=44,
    ),
    DemoReport(
        slug="dncc-uttara-sector-7-streetlight",
        issue_type="broken_streetlight",
        description="Footpath light has been out for three nights beside the Sector 7 park gate.",
        area_name="Uttara",
        latitude=23.8759,
        longitude=90.3795,
        severity="medium",
        status="verified",
        hours_ago=52,
    ),
    DemoReport(
        slug="dncc-uttara-sector-11-sidewalk",
        issue_type="damaged_sidewalk",
        description="Cracked concrete slabs and an uncovered utility pit obstruct pedestrians on Sonargaon Janapath.",
        area_name="Uttara",
        latitude=23.8742,
        longitude=90.3881,
        severity="high",
        status="in_progress",
        hours_ago=26,
    ),
    DemoReport(
        slug="dncc-gulshan-2-waterlogging",
        issue_type="waterlogging",
        description="Standing water blocks the Gulshan 2 circle slip road for hours after rain.",
        area_name="Gulshan",
        latitude=23.7925,
        longitude=90.4078,
        severity="high",
        status="in_progress",
        hours_ago=18,
    ),
    DemoReport(
        slug="dncc-gulshan-1-road-sign",
        issue_type="road_sign_damage",
        description="Bent directional traffic sign at Gulshan 1 intersection is partially obscured.",
        area_name="Gulshan",
        latitude=23.7806,
        longitude=90.4167,
        severity="low",
        status="verified",
        hours_ago=65,
    ),
    DemoReport(
        slug="dncc-mirpur-10-pothole",
        issue_type="pothole",
        description="Deep road depression under the Mirpur 10 metro station exit causes sudden braking.",
        area_name="Mirpur 10",
        latitude=23.8069,
        longitude=90.3687,
        severity="high",
        status="verified",
        hours_ago=14,
    ),
    DemoReport(
        slug="dncc-mirpur-10-waterlogging",
        issue_type="waterlogging",
        description="Clogged stormwater grate leaves ankle-deep water along the Mirpur 10 roundabout.",
        area_name="Mirpur 10",
        latitude=23.8078,
        longitude=90.3699,
        severity="high",
        status="verified",
        hours_ago=22,
    ),
    DemoReport(
        slug="dncc-mirpur-1-garbage",
        issue_type="garbage",
        description="Overflowing roadside waste container near Mirpur 1 bazaar spills onto the left lane.",
        area_name="Mirpur 1",
        latitude=23.7956,
        longitude=90.3537,
        severity="medium",
        status="in_progress",
        hours_ago=36,
    ),
    DemoReport(
        slug="dncc-mohammadpur-town-hall-pothole",
        issue_type="pothole",
        description="Worn asphalt patch at Mohammadpur Town Hall intersection creates a wide rut.",
        area_name="Mohammadpur",
        latitude=23.7662,
        longitude=90.3589,
        severity="medium",
        status="verified",
        hours_ago=48,
    ),
    DemoReport(
        slug="dncc-mohakhali-flyover-streetlight",
        issue_type="broken_streetlight",
        description="Three consecutive street lamps on the Mohakhali approach road are unlit after dusk.",
        area_name="Mohakhali",
        latitude=23.7776,
        longitude=90.4054,
        severity="high",
        status="verified",
        hours_ago=58,
    ),
    DemoReport(
        slug="dncc-badda-link-road-waterlogging",
        issue_type="waterlogging",
        description="Blocked side drain floods the Badda Link Road bus bay after moderate rainfall.",
        area_name="Badda",
        latitude=23.7808,
        longitude=90.4264,
        severity="high",
        status="verified",
        hours_ago=20,
    ),
    DemoReport(
        slug="dncc-farmgate-sidewalk-damage",
        issue_type="damaged_sidewalk",
        description="Broken footpath tiles near Farmgate footbridge force pedestrians onto the carriageway.",
        area_name="Farmgate",
        latitude=23.7561,
        longitude=90.3872,
        severity="medium",
        status="resolved",
        hours_ago=96,
    ),
    DemoReport(
        slug="dncc-tejgaon-industrial-garbage",
        issue_type="garbage",
        description="Uncollected construction and market waste pile along Tejgaon Satrasta service road.",
        area_name="Tejgaon",
        latitude=23.7605,
        longitude=90.4018,
        severity="medium",
        status="under_review",
        hours_ago=8,
    ),
    DemoReport(
        slug="dncc-pallabi-road-sign",
        issue_type="road_sign_damage",
        description="Faded and tilted school-zone crossing sign near Pallabi primary corridor.",
        area_name="Pallabi",
        latitude=23.8258,
        longitude=90.3654,
        severity="low",
        status="pending",
        hours_ago=4,
    ),
    # --- DSCC (Dhaka South City Corporation) — 15 records ---
    DemoReport(
        slug="dscc-dhanmondi-27-garbage",
        issue_type="garbage",
        description="Overflowing bin beside the Dhanmondi 27 market entrance is spilling onto the footpath.",
        area_name="Dhanmondi",
        latitude=23.7465,
        longitude=90.3760,
        severity="medium",
        status="verified",
        hours_ago=40,
    ),
    DemoReport(
        slug="dscc-dhanmondi-15-pothole",
        issue_type="pothole",
        description="Sharp-edged pothole near Dhanmondi 15 bus stand damages rickshaw and car tires.",
        area_name="Dhanmondi",
        latitude=23.7421,
        longitude=90.3738,
        severity="high",
        status="verified",
        hours_ago=28,
    ),
    DemoReport(
        slug="dscc-motijheel-bus-lane-pothole",
        issue_type="pothole",
        description="Deep pothole in the bus lane near Motijheel Shapla Chattar rattles every vehicle.",
        area_name="Motijheel",
        latitude=23.7330,
        longitude=90.4170,
        severity="high",
        status="resolved",
        hours_ago=120,
    ),
    DemoReport(
        slug="dscc-motijheel-sidewalk",
        issue_type="damaged_sidewalk",
        description="Sunken paving blocks outside Motijheel commercial block trap rainwater.",
        area_name="Motijheel",
        latitude=23.7312,
        longitude=90.4192,
        severity="medium",
        status="verified",
        hours_ago=50,
    ),
    DemoReport(
        slug="dscc-lalbagh-road-debris",
        issue_type="damaged_sidewalk",
        description="Brick debris left across the walkway near Lalbagh Fort gate slows the morning traffic.",
        area_name="Lalbagh",
        latitude=23.7225,
        longitude=90.3886,
        severity="low",
        status="pending",
        hours_ago=3,
    ),
    DemoReport(
        slug="dscc-shahbagh-waterlogging",
        issue_type="waterlogging",
        description="Drainage backflow pools along the Shahbagh museum frontage after heavy showers.",
        area_name="Shahbagh",
        latitude=23.7389,
        longitude=90.3958,
        severity="high",
        status="verified",
        hours_ago=16,
    ),
    DemoReport(
        slug="dscc-paltan-pothole",
        issue_type="pothole",
        description="Cracked asphalt trench near Purana Paltan intersection slows eastbound buses.",
        area_name="Purana Paltan",
        latitude=23.7318,
        longitude=90.4105,
        severity="high",
        status="in_progress",
        hours_ago=24,
    ),
    DemoReport(
        slug="dscc-gulistan-waterlogging",
        issue_type="waterlogging",
        description="Standing stormwater around Gulistan Zero Point pedestrian crossing.",
        area_name="Gulistan",
        latitude=23.7245,
        longitude=90.4110,
        severity="high",
        status="verified",
        hours_ago=32,
    ),
    DemoReport(
        slug="dscc-khilgaon-streetlight",
        issue_type="broken_streetlight",
        description="Flickering and dark street lamp near Khilgaon railgate approach creates blind spot.",
        area_name="Khilgaon",
        latitude=23.7425,
        longitude=90.4245,
        severity="medium",
        status="verified",
        hours_ago=46,
    ),
    DemoReport(
        slug="dscc-jatrabari-pothole",
        issue_type="pothole",
        description="Heavy truck wheel-track craters near Jatrabari intersection.",
        area_name="Jatrabari",
        latitude=23.7104,
        longitude=90.4352,
        severity="high",
        status="verified",
        hours_ago=19,
    ),
    DemoReport(
        slug="dscc-jatrabari-garbage",
        issue_type="garbage",
        description="Accumulated market waste along Jatrabari service lane.",
        area_name="Jatrabari",
        latitude=23.7118,
        longitude=90.4331,
        severity="medium",
        status="in_progress",
        hours_ago=38,
    ),
    DemoReport(
        slug="dscc-malibagh-waterlogging",
        issue_type="waterlogging",
        description="Blocked culvert near Malibagh rail crossing floods both lanes during rain.",
        area_name="Malibagh",
        latitude=23.7484,
        longitude=90.4132,
        severity="high",
        status="verified",
        hours_ago=21,
    ),
    DemoReport(
        slug="dscc-kakrail-road-sign",
        issue_type="road_sign_damage",
        description="One-way traffic sign twisted sideways near Kakrail church junction.",
        area_name="Kakrail",
        latitude=23.7364,
        longitude=90.4085,
        severity="low",
        status="resolved",
        hours_ago=110,
    ),
    DemoReport(
        slug="dscc-chawkbazar-other",
        issue_type="other",
        description="Loose overhead utility cable hanging low across Chawkbazar main street.",
        area_name="Chawkbazar",
        latitude=23.7165,
        longitude=90.3961,
        severity="high",
        status="verified",
        hours_ago=27,
    ),
    DemoReport(
        slug="dscc-sadarghat-sidewalk",
        issue_type="damaged_sidewalk",
        description="Broken kerbstone and exposed drain slab along Sadarghat approach road.",
        area_name="Sadarghat",
        latitude=23.7073,
        longitude=90.4106,
        severity="medium",
        status="under_review",
        hours_ago=6,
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
