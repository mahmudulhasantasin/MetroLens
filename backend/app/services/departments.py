"""Deterministic rule-based department proposal mapping (not AI)."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal


@dataclass(frozen=True)
class DepartmentResult:
    """Proposed city corporation department for an issue category."""

    code: str
    label_en: str
    label_bn: str
    source: Literal["rule_based"] = "rule_based"


_DEPARTMENT_TABLE: dict[str, tuple[str, str, str]] = {
    "pothole": ("roads_infrastructure", "Roads & Infrastructure", "সড়ক ও অবকাঠামো"),
    "damaged_sidewalk": ("roads_infrastructure", "Roads & Infrastructure", "সড়ক ও অবকাঠামো"),
    "waterlogging": ("drainage_waterlogging", "Drainage & Waterlogging", "পানি নিষ্কাশন"),
    "garbage": ("waste_management", "Waste Management", "বর্জ্য ব্যবস্থাপনা"),
    "broken_streetlight": ("street_lighting", "Street Lighting", "সড়কবাতি"),
    "road_sign_damage": ("traffic_signage", "Traffic & Signage", "ট্রাফিক ও চিহ্ন"),
    "other": ("general", "General", "সাধারণ"),
}


def resolve_department(issue_type: str) -> DepartmentResult:
    """Return the deterministic rule-based proposed department for a hazard category."""
    code, label_en, label_bn = _DEPARTMENT_TABLE.get(
        issue_type,
        _DEPARTMENT_TABLE["other"],
    )
    return DepartmentResult(
        code=code,
        label_en=label_en,
        label_bn=label_bn,
        source="rule_based",
    )
