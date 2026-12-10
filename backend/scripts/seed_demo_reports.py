"""Seed or remove clearly labelled demo hazard reports (``[DEMO]``).

Usage (run from ``backend/``)::

    .venv/Scripts/python.exe scripts/seed_demo_reports.py            # dry run, no DB writes
    .venv/Scripts/python.exe scripts/seed_demo_reports.py --confirm  # write to DATABASE_URL
    .venv/Scripts/python.exe scripts/seed_demo_reports.py --clean --confirm

Live Supabase ``profiles.id`` references ``auth.users(id)``, so the script
provisions two dedicated demo identities through the Supabase Admin API
(``demo.citizen@metrolens.app`` and ``demo.admin@metrolens.app``) instead of
borrowing a real citizen's account. Pass ``--reporter`` / ``--reviewer`` to use
existing profile ids instead.

Every seeded row is marked in three places: the ``[DEMO]`` description prefix,
``admin_notes``, and its deterministic id. ``--clean`` removes exactly those
rows plus the two demo identities. No AI flags are set, so nothing looks like
model output.
"""

from __future__ import annotations

import argparse
import secrets
import sys
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:  # allow `python scripts/...` without PYTHONPATH
    sys.path.insert(0, str(BACKEND_ROOT))

from sqlalchemy import delete, select  # noqa: E402
from sqlalchemy.orm import Session, sessionmaker  # noqa: E402

from app.core.config import get_settings  # noqa: E402
from app.db.models import Profile, Report, ReportStatusHistory  # noqa: E402
from app.db.session import get_engine, init_db  # noqa: E402
from app.services.demo_data import (  # noqa: E402
    DEMO_ADMIN_EMAIL,
    DEMO_ADMIN_NAME,
    DEMO_CITIZEN_EMAIL,
    DEMO_CITIZEN_NAME,
    DEMO_MARKER,
    DEMO_REPORTS,
    DemoReport,
    validate_demo_reports,
)
from app.services.jurisdiction import resolve_jurisdiction  # noqa: E402

SEED_NOTE = (
    "Seeded demo record for a MetroLens walkthrough. Not a real citizen submission; "
    "remove with scripts/seed_demo_reports.py --clean --confirm."
)


def _print_plan(entries: tuple[DemoReport, ...]) -> None:
    print(f"Planned demo records ({len(entries)}):")
    header = (
        f"{'slug':<42} {'jurisdiction':<12} {'type':<20} {'status':<12} {'severity':<9} area"
    )
    print(header)
    print("-" * len(header))
    for entry in entries:
        jur = resolve_jurisdiction(entry.latitude, entry.longitude)
        print(
            f"{entry.slug:<42} {jur.code:<12} {entry.issue_type:<20} "
            f"{entry.status:<12} {entry.severity:<9} {entry.area_name}"
        )


def _outside_scope(entries: tuple[DemoReport, ...]) -> list[str]:
    problems: list[str] = []
    for entry in entries:
        code = resolve_jurisdiction(entry.latitude, entry.longitude).code
        if code not in {"dncc", "dscc"}:
            problems.append(f"{entry.slug}: coordinate resolves to {code!r}, outside DNCC/DSCC")
    return problems


def _supabase_admin():
    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_service_role_key:
        return None
    from supabase import create_client

    return create_client(settings.supabase_url, settings.supabase_service_role_key)


def _find_auth_user(client, email: str) -> uuid.UUID | None:
    try:
        users = client.auth.admin.list_users()
    except Exception as exc:  # noqa: BLE001
        print(f"Supabase Admin API list_users failed: {exc}", file=sys.stderr)
        return None
    for user in users or []:
        user_email = getattr(user, "email", None)
        if user_email and user_email.lower() == email.lower():
            return uuid.UUID(str(user.id))
    return None


def _provision_identity(
    client, email: str, full_name: str, role: str
) -> tuple[uuid.UUID | None, str | None]:
    """Return (user_id, generated_password_if_new)."""
    existing = _find_auth_user(client, email)
    if existing is not None:
        return existing, None
    password = secrets.token_urlsafe(12)
    try:
        created = client.auth.admin.create_user(
            {"email": email, "password": password, "email_confirm": True}
        )
        user = getattr(created, "user", None) or created
        return uuid.UUID(str(user.id)), password
    except Exception as exc:  # noqa: BLE001
        print(f"Could not provision {email}: {exc}", file=sys.stderr)
        return None, None


def _ensure_profile(db: Session, profile_id: uuid.UUID, full_name: str, role: str) -> Profile:
    profile = db.get(Profile, profile_id)
    if profile is None:
        profile = Profile(id=profile_id, full_name=full_name, role=role)
        db.add(profile)
        db.flush()
    return profile


def _existing_profile(db: Session, profile_id: uuid.UUID) -> Profile | None:
    return db.get(Profile, profile_id)


def _delete_demo_rows(db: Session, *, admin_client=None) -> int:
    ids = [entry.report_id for entry in DEMO_REPORTS]
    db.execute(delete(ReportStatusHistory).where(ReportStatusHistory.report_id.in_(ids)))
    removed = db.execute(delete(Report).where(Report.id.in_(ids))).rowcount or 0

    demo_names = (DEMO_ADMIN_NAME, DEMO_CITIZEN_NAME)
    demo_profiles = db.scalars(select(Profile).where(Profile.full_name.in_(demo_names))).all()
    for profile in demo_profiles:
        still_used = db.scalar(select(Report.id).where(Report.user_id == profile.id).limit(1))
        if still_used is None:
            db.execute(delete(Profile).where(Profile.id == profile.id))
    db.commit()

    # Remove the demo auth identities too, so a later run can recreate them cleanly.
    if admin_client is not None:
        for email in (DEMO_CITIZEN_EMAIL, DEMO_ADMIN_EMAIL):
            user_id = _find_auth_user(admin_client, email)
            if user_id is not None:
                try:
                    admin_client.auth.admin.delete_user(str(user_id))
                except Exception as exc:  # noqa: BLE001
                    print(f"Could not delete demo auth user {email}: {exc}", file=sys.stderr)
    return removed


def _seed(db: Session, reporter_id: uuid.UUID, reviewer_id: uuid.UUID) -> int:
    now = datetime.now(timezone.utc)
    created = 0
    for entry in DEMO_REPORTS:
        created_at = now - timedelta(hours=entry.hours_ago)
        reviewed_at = (
            None
            if entry.status in {"pending", "submitted", "under_review"}
            else created_at + timedelta(hours=2)
        )
        resolved_at = (
            reviewed_at + timedelta(hours=6)
            if entry.status == "resolved" and reviewed_at is not None
            else None
        )

        report = Report(
            id=entry.report_id,
            user_id=reporter_id,
            issue_type=entry.issue_type,
            description=entry.labelled_description,
            area_name=entry.area_name,
            image_path=entry.image_path,
            latitude=entry.latitude,
            longitude=entry.longitude,
            location_source="manual",
            ai_detected=False,
            user_confirmed_ai=None,
            ai_confidence=None,
            bounding_boxes=[],
            severity=entry.severity,
            severity_source="user_provided",
            status=entry.status,
            admin_notes=SEED_NOTE,
            reviewed_by=reviewer_id if reviewed_at else None,
            reviewed_at=reviewed_at,
            resolution_notes=(
                f"{DEMO_MARKER} Repaired during the walkthrough scenario."
                if entry.status == "resolved"
                else None
            ),
            resolved_by=reviewer_id if resolved_at else None,
            resolved_at=resolved_at,
            created_at=created_at,
            updated_at=resolved_at or reviewed_at or created_at,
        )
        db.add(report)
        db.flush()

        db.add(
            ReportStatusHistory(
                report_id=report.id,
                previous_status="pending",
                new_status=entry.status,
                changed_by=reviewer_id,
                reason=SEED_NOTE,
                created_at=reviewed_at or created_at,
            )
        )
        created += 1

    db.commit()
    return created


def _resolve_identities(
    db: Session, admin_client, args: argparse.Namespace
) -> tuple[uuid.UUID, uuid.UUID, list[str]]:
    notes: list[str] = []

    if args.reporter:
        reporter = _existing_profile(db, uuid.UUID(args.reporter))
        if reporter is None:
            raise SystemExit(f"--reporter {args.reporter} is not an existing profile id.")
        reporter_id = reporter.id
    else:
        if admin_client is None:
            raise SystemExit(
                "Supabase service credentials are missing and --reporter was not given. "
                "Set SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY or pass --reporter <profile-uuid>."
            )
        reporter_id, password = _provision_identity(
            admin_client, DEMO_CITIZEN_EMAIL, DEMO_CITIZEN_NAME, "citizen"
        )
        if reporter_id is None:
            raise SystemExit("Failed to provision the demo citizen identity.")
        if password:
            notes.append(f"Demo citizen login: {DEMO_CITIZEN_EMAIL} / {password}")
        _ensure_profile(db, reporter_id, DEMO_CITIZEN_NAME, "citizen")

    if args.reviewer:
        reviewer = _existing_profile(db, uuid.UUID(args.reviewer))
        if reviewer is None:
            raise SystemExit(f"--reviewer {args.reviewer} is not an existing profile id.")
        reviewer_id = reviewer.id
    else:
        if admin_client is None:
            raise SystemExit(
                "Supabase service credentials are missing and --reviewer was not given. "
                "Set SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY or pass --reviewer <profile-uuid>."
            )
        reviewer_id, password = _provision_identity(
            admin_client, DEMO_ADMIN_EMAIL, DEMO_ADMIN_NAME, "admin"
        )
        if reviewer_id is None:
            raise SystemExit("Failed to provision the demo moderator identity.")
        if password:
            notes.append(f"Demo moderator login: {DEMO_ADMIN_EMAIL} / {password}")
        _ensure_profile(db, reviewer_id, DEMO_ADMIN_NAME, "admin")

    db.commit()
    return reporter_id, reviewer_id, notes


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--confirm",
        action="store_true",
        help="actually write to DATABASE_URL (without it the script only prints a plan)",
    )
    parser.add_argument(
        "--clean",
        action="store_true",
        help="delete the demo records and demo identities instead of creating them",
    )
    parser.add_argument("--reporter", help="existing profiles.id to own the demo reports")
    parser.add_argument("--reviewer", help="existing profiles.id to record as the moderator")
    args = parser.parse_args(argv)

    problems = validate_demo_reports() + _outside_scope(DEMO_REPORTS)
    if problems:
        print("Dataset problems found:", file=sys.stderr)
        for problem in problems:
            print(f"  - {problem}", file=sys.stderr)
        return 2

    _print_plan(DEMO_REPORTS)

    if not args.confirm:
        print("\nDry run only. Re-run with --confirm to write these rows to DATABASE_URL.")
        print(
            "On --confirm the script provisions demo.citizen@metrolens.app and "
            "demo.admin@metrolens.app through the Supabase Admin API (unless "
            "--reporter/--reviewer are supplied)."
        )
        print(
            "These rows are labelled [DEMO] and are NOT real citizen reports. "
            "Remove them with --clean --confirm after the demo."
        )
        return 0

    init_db()
    engine = get_engine()
    if engine is None:
        print("DATABASE_URL is not configured; refusing to write.", file=sys.stderr)
        return 3

    admin_client = _supabase_admin()
    factory = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    with factory() as db:
        if args.clean:
            removed = _delete_demo_rows(db, admin_client=admin_client)
            print(f"\nRemoved {removed} demo report(s) and the demo-only identities.")
            return 0

        # Clear any earlier seed first so re-runs stay idempotent (the demo
        # profiles are deleted only when they no longer own reports).
        _delete_demo_rows(db, admin_client=None)

        try:
            reporter_id, reviewer_id, notes = _resolve_identities(db, admin_client, args)
        except SystemExit as exc:
            print(str(exc), file=sys.stderr)
            return 4

        created = _seed(db, reporter_id, reviewer_id)

        print(f"\nReporter  : {reporter_id}")
        print(f"Reviewer  : {reviewer_id}")
        for note in notes:
            print(note)
        print(f"Seeded {created} demo report(s). Public statuses: verified / in_progress / resolved.")
        print("Photos are placeholder paths (no Storage object), so public cards show no image.")
        print("Remove them after the demo with: --clean --confirm")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
