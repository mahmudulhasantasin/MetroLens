"""Deterministic Dhaka City Corporation (DNCC / DSCC) point-in-polygon lookup."""

from __future__ import annotations

import json
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any, Literal

JurisdictionCode = Literal["dncc", "dscc", "unknown"]

_DATA_PATH = Path(__file__).resolve().parents[1] / "data" / "dhaka_city_corporations.json"

_LABELS: dict[str, tuple[str, str]] = {
    "dncc": ("Dhaka North City Corporation", "ঢাকা উত্তর সিটি কর্পোরেশন"),
    "dscc": ("Dhaka South City Corporation", "ঢাকা দক্ষিণ সিটি কর্পোরেশন"),
    "unknown": (
        "Outside Dhaka City Corporation — admin assigns",
        "ঢাকা সিটি কর্পোরেশনের বাইরে — অ্যাডমিন নির্ধারণ করবেন",
    ),
}


@dataclass(frozen=True)
class JurisdictionResult:
    """Resolved city corporation jurisdiction for a coordinate pair."""

    code: JurisdictionCode
    label_en: str
    label_bn: str


@dataclass(frozen=True)
class _PolygonEntry:
    code: JurisdictionCode
    bbox: tuple[float, float, float, float]  # min_lng, min_lat, max_lng, max_lat
    rings: list[list[tuple[float, float]]]  # [outer, hole1, hole2, ...]


def _ring_contains(ring: list[tuple[float, float]], lng: float, lat: float) -> bool:
    """Ray-casting point-in-ring test with x=lng, y=lat."""
    inside = False
    n = len(ring)
    if n < 3:
        return False
    j = n - 1
    for i in range(n):
        xi, yi = ring[i]
        xj, yj = ring[j]
        if ((yi > lat) != (yj > lat)) and (
            lng < (xj - xi) * (lat - yi) / ((yj - yi) or 1e-15) + xi
        ):
            inside = not inside
        j = i
    return inside


def point_in_polygon_rings(
    rings: list[list[tuple[float, float]]],
    lng: float,
    lat: float,
) -> bool:
    """Return True if (lng, lat) is inside outer ring[0] and not inside any hole ring[1:]."""
    if not rings or not _ring_contains(rings[0], lng, lat):
        return False
    for hole in rings[1:]:
        if _ring_contains(hole, lng, lat):
            return False
    return True


def _extract_polygons(code: JurisdictionCode, geometry: dict[str, Any]) -> list[_PolygonEntry]:
    geom_type = geometry.get("type")
    coords = geometry.get("coordinates") or []
    raw_polys: list[list[list[list[float]]]] = []
    if geom_type == "Polygon":
        raw_polys = [coords]
    elif geom_type == "MultiPolygon":
        raw_polys = coords

    entries: list[_PolygonEntry] = []
    for poly in raw_polys:
        if not poly or not poly[0]:
            continue
        rings = [[(float(pt[0]), float(pt[1])) for pt in ring] for ring in poly if len(ring) >= 3]
        if not rings:
            continue
        xs = [pt[0] for pt in rings[0]]
        ys = [pt[1] for pt in rings[0]]
        entries.append(
            _PolygonEntry(
                code=code,
                bbox=(min(xs), min(ys), max(xs), max(ys)),
                rings=rings,
            )
        )
    return entries


@lru_cache(maxsize=1)
def _load_polygons() -> tuple[_PolygonEntry, ...]:
    with _DATA_PATH.open("r", encoding="utf-8") as fh:
        payload = json.load(fh)
    entries: list[_PolygonEntry] = []
    for item in payload.get("jurisdictions", []):
        code = item.get("code")
        if code not in ("dncc", "dscc"):
            continue
        entries.extend(_extract_polygons(code, item.get("geometry") or {}))
    return tuple(entries)


def resolve_jurisdiction(lat: float, lng: float) -> JurisdictionResult:
    """Resolve (lat, lng) to DNCC, DSCC, or unknown using baked OCHA COD-AB boundaries."""
    for entry in _load_polygons():
        min_x, min_y, max_x, max_y = entry.bbox
        if not (min_x <= lng <= max_x and min_y <= lat <= max_y):
            continue
        if point_in_polygon_rings(entry.rings, lng, lat):
            label_en, label_bn = _LABELS[entry.code]
            return JurisdictionResult(code=entry.code, label_en=label_en, label_bn=label_bn)

    label_en, label_bn = _LABELS["unknown"]
    return JurisdictionResult(code="unknown", label_en=label_en, label_bn=label_bn)
