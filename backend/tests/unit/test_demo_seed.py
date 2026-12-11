"""Guards for the demo seed dataset: honest labels, real jurisdiction, no AI claims."""

from __future__ import annotations

from app.services.demo_data import (
    ALLOWED_ISSUE_TYPES,
    ALLOWED_STATUSES,
    DEMO_MARKER,
    DEMO_REPORTS,
    PUBLIC_VISIBLE_STATUSES,
    DemoReport,
    demo_admin_id,
    demo_citizen_id,
    validate_demo_reports,
)
from app.services.jurisdiction import resolve_jurisdiction
from scripts.seed_demo_reports import main


def test_demo_dataset_is_structurally_valid() -> None:
    assert validate_demo_reports() == []


def test_every_demo_description_is_labelled() -> None:
    for entry in DEMO_REPORTS:
        assert entry.labelled_description.startswith(f"{DEMO_MARKER} ")
        assert entry.description and not entry.description.startswith(DEMO_MARKER)


def test_demo_coordinates_fall_inside_dncc_or_dscc() -> None:
    codes = {resolve_jurisdiction(entry.latitude, entry.longitude).code for entry in DEMO_REPORTS}
    assert codes == {"dncc", "dscc"}
    north = [e for e in DEMO_REPORTS if e.slug.startswith("dncc-")]
    south = [e for e in DEMO_REPORTS if e.slug.startswith("dscc-")]
    assert len(north) == 15 and len(south) == 15 and len(DEMO_REPORTS) == 30
    for entry in north:
        assert resolve_jurisdiction(entry.latitude, entry.longitude).code == "dncc"
    for entry in south:
        assert resolve_jurisdiction(entry.latitude, entry.longitude).code == "dscc"


def test_demo_dataset_covers_public_and_moderation_states() -> None:
    statuses = {entry.status for entry in DEMO_REPORTS}
    assert statuses <= ALLOWED_STATUSES
    assert len(statuses & PUBLIC_VISIBLE_STATUSES) >= 3
    assert "pending" in statuses  # so the moderator queue is non-empty too


def test_demo_dataset_uses_only_supported_categories() -> None:
    assert {entry.issue_type for entry in DEMO_REPORTS} <= ALLOWED_ISSUE_TYPES


def test_demo_ids_are_deterministic_and_distinct() -> None:
    first = [entry.report_id for entry in DEMO_REPORTS]
    second = [entry.report_id for entry in DEMO_REPORTS]
    assert first == second
    assert len(set(first)) == len(first)
    assert demo_admin_id() != demo_citizen_id()


def test_demo_model_carries_no_ai_fields() -> None:
    """Demo rows must never look like model output."""
    field_names = set(DemoReport.__dataclass_fields__)
    assert field_names.isdisjoint({"ai_detected", "ai_confidence", "bounding_boxes"})


def test_dry_run_writes_nothing_and_exits_zero(capsys) -> None:
    assert main([]) == 0
    out = capsys.readouterr().out
    assert "Dry run only" in out
    assert DEMO_MARKER in out or "[DEMO]" in out
