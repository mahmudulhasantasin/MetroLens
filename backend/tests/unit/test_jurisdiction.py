"""Unit tests for Dhaka City Corporation jurisdiction lookup and department mapping."""

from __future__ import annotations

import pytest

from app.services.departments import resolve_department
from app.services.jurisdiction import point_in_polygon_rings, resolve_jurisdiction


@pytest.mark.parametrize(
    ("name", "lat", "lng", "expected_code"),
    [
        ("Banani", 23.7937, 90.4066, "dncc"),
        ("Lalbagh", 23.7197, 90.3878, "dscc"),
        ("Gulistan", 23.7245, 90.4110, "dscc"),
        ("Uttara", 23.8759, 90.3795, "dncc"),
        ("Keraniganj", 23.7000, 90.3200, "unknown"),
        ("Gazipur", 24.0050, 90.4260, "unknown"),
    ],
)
def test_resolve_jurisdiction_known_points(
    name: str,
    lat: float,
    lng: float,
    expected_code: str,
) -> None:
    res = resolve_jurisdiction(lat, lng)
    assert res.code == expected_code, f"{name} resolved to {res.code}, expected {expected_code}"
    assert res.label_en
    assert res.label_bn


def test_point_in_polygon_respects_holes() -> None:
    outer = [(0.0, 0.0), (10.0, 0.0), (10.0, 10.0), (0.0, 10.0), (0.0, 0.0)]
    hole = [(3.0, 3.0), (7.0, 3.0), (7.0, 7.0), (3.0, 7.0), (3.0, 3.0)]
    rings = [outer, hole]

    assert point_in_polygon_rings(rings, 1.0, 1.0) is True
    assert point_in_polygon_rings(rings, 5.0, 5.0) is False
    assert point_in_polygon_rings(rings, 12.0, 5.0) is False


@pytest.mark.parametrize(
    ("issue_type", "expected_en"),
    [
        ("pothole", "Roads & Infrastructure"),
        ("damaged_sidewalk", "Roads & Infrastructure"),
        ("waterlogging", "Drainage & Waterlogging"),
        ("garbage", "Waste Management"),
        ("broken_streetlight", "Street Lighting"),
        ("road_sign_damage", "Traffic & Signage"),
        ("other", "General"),
        ("unexpected_value", "General"),
    ],
)
def test_resolve_department_rule_table(issue_type: str, expected_en: str) -> None:
    dept = resolve_department(issue_type)
    assert dept.label_en == expected_en
    assert dept.label_bn
    assert dept.source == "rule_based"
