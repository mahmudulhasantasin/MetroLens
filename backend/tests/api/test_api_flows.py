"""API integration tests covering health, auth, detection, report lifecycle, privacy, and admin RBAC."""

from __future__ import annotations

import io
import uuid
from contextlib import contextmanager
from dataclasses import dataclass

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.rate_limit import limiter
from app.core.security import AuthenticatedUser, get_current_user, get_optional_user
from app.db.models import Base, Profile
from app.db.session import get_db
from app.main import create_app
from app.schemas.detection import BoundingBox, DetectionItem
from app.services.detection import InferenceResult, get_detector
from app.services.storage import get_storage_service


class FakeStorage:
    def __init__(self) -> None:
        self.objects: dict[str, bytes] = {}
        self.single_calls = 0
        self.batch_calls = 0

    def upload_report_image(self, user_id: uuid.UUID, clean_bytes: bytes, extension: str, mime_type: str) -> str:
        del mime_type
        key = f"reports/{user_id}/{uuid.uuid4()}{extension}"
        self.objects[key] = clean_bytes
        return key

    def upload_resolution_image(self, report_id: uuid.UUID, clean_bytes: bytes, extension: str, mime_type: str) -> str:
        del mime_type
        key = f"resolutions/{report_id}/{uuid.uuid4()}{extension}"
        self.objects[key] = clean_bytes
        return key

    def create_signed_url(self, object_path: str, expires_in: int = 300) -> str:
        self.single_calls += 1
        return f"https://storage.local/signed/{object_path}?ttl={expires_in}"

    def create_signed_urls(self, object_paths: list[str], expires_in: int = 300) -> dict[str, str | None]:
        self.batch_calls += 1
        return {
            p: f"https://storage.local/signed/{p}?ttl={expires_in}"
            for p in dict.fromkeys(object_paths)
            if p
        }

    def delete_object(self, object_path: str) -> None:
        self.objects.pop(object_path, None)


class FakeDetector:
    is_loaded = True

    def load(self) -> None:
        pass

    async def detect(self, rgb_image: Image.Image) -> InferenceResult:
        del rgb_image
        return InferenceResult(
            detections=[
                DetectionItem(
                    class_name="pothole",
                    confidence=0.88,
                    bbox=BoundingBox(x1=20, y1=30, x2=140, y2=150),
                )
            ],
            inference_time_ms=42,
            heuristic_severity="high",
        )


def _jpeg_bytes() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (320, 240), color=(90, 90, 90)).save(buf, format="JPEG")
    return buf.getvalue()


@dataclass
class ApiTestContext:
    client: TestClient
    citizen_id: uuid.UUID
    other_citizen_id: uuid.UUID
    admin_id: uuid.UUID
    storage: FakeStorage
    set_actor: callable


@pytest.fixture()
def api_ctx() -> ApiTestContext:
    limiter.reset()
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)

    citizen_id = uuid.uuid4()
    other_citizen_id = uuid.uuid4()
    admin_id = uuid.uuid4()

    with TestingSession() as s:
        s.add_all(
            [
                Profile(id=citizen_id, full_name="Citizen One", role="citizen"),
                Profile(id=other_citizen_id, full_name="Citizen Two", role="citizen"),
                Profile(id=admin_id, full_name="Admin User", role="admin"),
            ]
        )
        s.commit()

    current_actor = {"user": AuthenticatedUser(citizen_id, "c1@test.local", "Citizen One", "citizen")}
    fake_storage = FakeStorage()
    fake_detector = FakeDetector()

    app = create_app()

    def override_db():
        db: Session = TestingSession()
        try:
            yield db
        finally:
            db.close()

    def override_user() -> AuthenticatedUser:
        return current_actor["user"]

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_current_user] = override_user
    app.dependency_overrides[get_optional_user] = lambda: current_actor["user"]
    app.dependency_overrides[get_storage_service] = lambda: fake_storage
    app.dependency_overrides[get_detector] = lambda: fake_detector

    client = TestClient(app)
    return ApiTestContext(
        client=client,
        citizen_id=citizen_id,
        other_citizen_id=other_citizen_id,
        admin_id=admin_id,
        storage=fake_storage,
        set_actor=lambda u: current_actor.__setitem__("user", u),
    )


def test_health_and_unauth_guards() -> None:
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)

    app = create_app()
    app.dependency_overrides[get_db] = lambda: (yield from [TestingSession()])
    client = TestClient(app)
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"

    unauth = client.post("/api/v1/auth/verify")
    assert unauth.status_code == 401

    assert client.get("/api/v1/notifications").status_code == 401
    assert client.get("/api/v1/reports/check-duplicates?issue_type=pothole&lat=23.78&lng=90.40").status_code == 401
    assert client.post(f"/api/v1/reports/{uuid.uuid4()}/verify").status_code == 401


def test_full_citizen_to_admin_to_public_map_flow(api_ctx: ApiTestContext) -> None:
    img = _jpeg_bytes()

    # 1. Citizen detects pothole
    det_res = api_ctx.client.post(
        "/api/v1/detection/potholes",
        files={"file": ("pothole.jpg", img, "image/jpeg")},
    )
    assert det_res.status_code == 200
    det_json = det_res.json()
    assert det_json["detections"][0]["class_name"] == "pothole"
    log_id = det_json["detection_log_id"]

    # 2. Citizen submits report referencing detection_log_id
    rep_res = api_ctx.client.post(
        "/api/v1/reports",
        files={"file": ("pothole.jpg", img, "image/jpeg")},
        data={
            "issue_type": "pothole",
            "description": "Deep pothole near bus stop lane.",
            "latitude": "23.7808",
            "longitude": "90.4071",
            "location_source": "gps",
            "severity": "high",
            "severity_source": "heuristic_bbox",
            "detection_log_id": log_id,
            "user_confirmed_ai": "true",
        },
    )
    assert rep_res.status_code == 201
    report = rep_res.json()
    report_id = report["id"]
    assert report["status"] == "pending"
    assert report["ai_detected"] is True
    assert report["user_confirmed_ai"] is True

    # 3. Pending report is NOT on public map
    pub_before = api_ctx.client.get("/api/v1/reports/public")
    assert pub_before.status_code == 200
    assert pub_before.json()["total"] == 0

    # 4. Another citizen CANNOT read or update this private report or access admin routes
    api_ctx.set_actor(AuthenticatedUser(api_ctx.other_citizen_id, "c2@test.local", "Citizen Two", "citizen"))
    assert api_ctx.client.get(f"/api/v1/reports/{report_id}").status_code == 403
    assert api_ctx.client.get("/api/v1/admin/reports").status_code == 403
    assert api_ctx.client.patch(
        f"/api/v1/admin/reports/{report_id}/status",
        json={"status": "verified"},
    ).status_code == 403

    # 5. Admin verifies report
    api_ctx.set_actor(AuthenticatedUser(api_ctx.admin_id, "admin@test.local", "Admin", "admin"))
    verify_res = api_ctx.client.patch(
        f"/api/v1/admin/reports/{report_id}/status",
        json={"status": "verified", "admin_notes": "Confirmed hazard.", "severity": "high"},
    )
    assert verify_res.status_code == 200
    assert verify_res.json()["status"] == "verified"
    assert verify_res.json()["severity_source"] == "admin_verified"

    # 6. Verified report now appears on public map WITHOUT PII or image_url
    pub_after = api_ctx.client.get("/api/v1/reports/public")
    assert pub_after.status_code == 200
    items = pub_after.json()["items"]
    assert len(items) == 1
    assert "user_id" not in items[0]
    assert "admin_notes" not in items[0]
    assert "image_url" not in items[0]
    assert "image_path" not in items[0]

    # 7. Owner cannot edit locked non-pending report
    api_ctx.set_actor(AuthenticatedUser(api_ctx.citizen_id, "c1@test.local", "Citizen One", "citizen"))
    locked = api_ctx.client.patch(
        f"/api/v1/reports/{report_id}",
        json={"description": "Trying to edit after verification"},
    )
    assert locked.status_code == 409

    # 8. Admin analytics reflect real DB rows
    api_ctx.set_actor(AuthenticatedUser(api_ctx.admin_id, "admin@test.local", "Admin", "admin"))
    analytics = api_ctx.client.get("/api/v1/admin/analytics")
    assert analytics.status_code == 200
    a_json = analytics.json()
    assert a_json["reports_by_status"]["verified"] == 1
    assert a_json["ai_metrics"]["total_inferences"] == 1
    assert a_json["ai_metrics"]["user_confirmed_ai_reports"] == 1


def test_severity_provenance_and_detection_log_ownership_enforced(api_ctx: ApiTestContext) -> None:
    img = _jpeg_bytes()

    # 1. Cannot claim heuristic_bbox without a detection_log_id
    no_log = api_ctx.client.post(
        "/api/v1/reports",
        files={"file": ("p.jpg", img, "image/jpeg")},
        data={
            "issue_type": "pothole",
            "description": "Pothole report without server detection log.",
            "latitude": "23.78",
            "longitude": "90.40",
            "location_source": "manual",
            "severity": "high",
            "severity_source": "heuristic_bbox",
        },
    )
    assert no_log.status_code == 400
    assert no_log.json()["error"]["code"] == "INVALID_SEVERITY_SOURCE"

    # 2. Cannot claim heuristic_bbox on manual issue types
    manual_type = api_ctx.client.post(
        "/api/v1/reports",
        files={"file": ("g.jpg", img, "image/jpeg")},
        data={
            "issue_type": "garbage",
            "description": "Garbage pile near street corner.",
            "latitude": "23.78",
            "longitude": "90.40",
            "location_source": "manual",
            "severity": "medium",
            "severity_source": "heuristic_bbox",
        },
    )
    assert manual_type.status_code == 400
    assert manual_type.json()["error"]["code"] == "INVALID_SEVERITY_SOURCE"

    # 3. Cannot claim admin_verified as citizen
    admin_sev = api_ctx.client.post(
        "/api/v1/reports",
        files={"file": ("p.jpg", img, "image/jpeg")},
        data={
            "issue_type": "pothole",
            "description": "Pothole report claiming admin severity.",
            "latitude": "23.78",
            "longitude": "90.40",
            "location_source": "manual",
            "severity": "high",
            "severity_source": "admin_verified",
        },
    )
    assert admin_sev.status_code == 400
    assert admin_sev.json()["error"]["code"] == "INVALID_SEVERITY_SOURCE"

    # 4. Detection log owned by Citizen One cannot be hijacked by Citizen Two
    det_res = api_ctx.client.post(
        "/api/v1/detection/potholes",
        files={"file": ("pothole.jpg", img, "image/jpeg")},
    )
    log_id = det_res.json()["detection_log_id"]

    api_ctx.set_actor(AuthenticatedUser(api_ctx.other_citizen_id, "c2@test.local", "Citizen Two", "citizen"))
    hijack = api_ctx.client.post(
        "/api/v1/reports",
        files={"file": ("pothole.jpg", img, "image/jpeg")},
        data={
            "issue_type": "pothole",
            "description": "Trying to reuse another user detection log.",
            "latitude": "23.78",
            "longitude": "90.40",
            "location_source": "manual",
            "severity": "low",
            "severity_source": "heuristic_bbox",
            "detection_log_id": log_id,
            "user_confirmed_ai": "true",
        },
    )
    assert hijack.status_code == 400
    assert hijack.json()["error"]["code"] == "INVALID_DETECTION_LOG"

    # 5. Valid owner submitting heuristic_bbox gets server-derived severity (overrides spoofed 'low')
    api_ctx.set_actor(AuthenticatedUser(api_ctx.citizen_id, "c1@test.local", "Citizen One", "citizen"))
    valid = api_ctx.client.post(
        "/api/v1/reports",
        files={"file": ("pothole.jpg", img, "image/jpeg")},
        data={
            "issue_type": "pothole",
            "description": "Valid pothole report with server heuristic check.",
            "latitude": "23.78",
            "longitude": "90.40",
            "location_source": "manual",
            "severity": "low",
            "severity_source": "heuristic_bbox",
            "detection_log_id": log_id,
            "user_confirmed_ai": "true",
        },
    )
    assert valid.status_code == 201
    assert valid.json()["severity"] == "high"
    assert valid.json()["severity_source"] == "heuristic_bbox"


def test_seven_categories_area_search_proximity_and_batch_signing(api_ctx: ApiTestContext) -> None:
    img = _jpeg_bytes()

    # Submit 2 new non-pothole categories with area_name
    r1 = api_ctx.client.post(
        "/api/v1/reports",
        files={"file": ("light.jpg", img, "image/jpeg")},
        data={
            "issue_type": "broken_streetlight",
            "description": "Streetlight completely out near Banani bridge crosswalk.",
            "area_name": "Banani",
            "latitude": "23.7937",
            "longitude": "90.4066",
            "location_source": "manual",
            "severity": "medium",
            "severity_source": "user_provided",
        },
    )
    assert r1.status_code == 201
    r1_json = r1.json()
    assert r1_json["issue_type"] == "broken_streetlight"
    assert r1_json["area_name"] == "Banani"
    assert r1_json["ai_detected"] is False
    assert r1_json["user_confirmed_ai"] is None

    r2 = api_ctx.client.post(
        "/api/v1/reports",
        files={"file": ("sidewalk.jpg", img, "image/jpeg")},
        data={
            "issue_type": "damaged_sidewalk",
            "description": "Broken pavement slab next to Gulshan Circle 2.",
            "area_name": "Gulshan",
            "latitude": "23.7949",
            "longitude": "90.4143",
            "location_source": "manual",
            "severity": "high",
            "severity_source": "user_provided",
        },
    )
    assert r2.status_code == 201
    r2_id = r2.json()["id"]

    # Listing citizen reports uses batched signed URLs (1 batch call, not N single calls)
    before_single = api_ctx.storage.single_calls
    before_batch = api_ctx.storage.batch_calls
    my_list = api_ctx.client.get("/api/v1/reports/me?search=Banani")
    assert my_list.status_code == 200
    assert my_list.json()["total"] == 1
    assert my_list.json()["items"][0]["id"] == r1_json["id"]
    assert api_ctx.storage.batch_calls == before_batch + 1
    assert api_ctx.storage.single_calls == before_single

    # Admin verifies both reports
    api_ctx.set_actor(AuthenticatedUser(api_ctx.admin_id, "admin@test.local", "Admin", "admin"))
    for rid in (r1_json["id"], r2_id):
        res = api_ctx.client.patch(f"/api/v1/admin/reports/{rid}/status", json={"status": "verified"})
        assert res.status_code == 200

    # Public map search, severity filter, and proximity filter
    sev_res = api_ctx.client.get("/api/v1/reports/public?severity=high&search=Gulshan")
    assert sev_res.status_code == 200
    assert sev_res.json()["total"] == 1
    assert sev_res.json()["items"][0]["issue_type"] == "damaged_sidewalk"

    near_res = api_ctx.client.get("/api/v1/reports/public?lat=23.7937&lng=90.4066&radius_km=5")
    assert near_res.status_code == 200
    near_items = near_res.json()["items"]
    assert len(near_items) == 2
    assert near_items[0]["id"] == r1_json["id"]
    assert near_items[0]["distance_km"] == 0.0
    assert near_items[1]["distance_km"] > 0.0

    # Mismatched lat without lng rejected
    bad_geo = api_ctx.client.get("/api/v1/reports/public?lat=23.79")
    assert bad_geo.status_code == 400
    assert bad_geo.json()["error"]["code"] == "INVALID_COORDINATES"


def test_unexpected_exception_returns_cors_and_safe_error() -> None:
    app = create_app()

    @app.get("/_test_boom")
    def boom():
        raise RuntimeError("sensitive internal connection string")

    client = TestClient(app, raise_server_exceptions=False)
    res = client.get("/_test_boom", headers={"Origin": "http://localhost:3000"})
    assert res.status_code == 500
    assert res.headers.get("access-control-allow-origin") == "http://localhost:3000"
    body = res.json()
    assert body["error"]["code"] == "INTERNAL_ERROR"
    assert "sensitive" not in body["error"]["message"]


def test_pre_003_database_without_area_name_column_still_works() -> None:
    """Verify live pre-migration DBs lacking reports.area_name do not fail on list/create."""
    from sqlalchemy import text as sa_text

    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    with engine.begin() as conn:
        conn.execute(
            sa_text(
                """
                CREATE TABLE profiles (
                    id VARCHAR(36) PRIMARY KEY,
                    full_name TEXT,
                    role VARCHAR(16) NOT NULL DEFAULT 'citizen',
                    created_at DATETIME NOT NULL,
                    updated_at DATETIME NOT NULL
                )
                """
            )
        )
        conn.execute(
            sa_text(
                """
                CREATE TABLE detection_logs (
                    id VARCHAR(36) PRIMARY KEY,
                    user_id VARCHAR(36),
                    report_id VARCHAR(36),
                    model_name VARCHAR(128) NOT NULL,
                    model_version VARCHAR(256) NOT NULL,
                    inference_duration_ms INTEGER NOT NULL,
                    max_confidence FLOAT,
                    detection_count INTEGER NOT NULL DEFAULT 0,
                    detections JSON NOT NULL,
                    image_width INTEGER NOT NULL,
                    image_height INTEGER NOT NULL,
                    image_mime_type VARCHAR(64) NOT NULL,
                    status VARCHAR(16) NOT NULL,
                    error_code VARCHAR(64),
                    created_at DATETIME NOT NULL
                )
                """
            )
        )
        conn.execute(
            sa_text(
                """
                CREATE TABLE reports (
                    id VARCHAR(36) PRIMARY KEY,
                    user_id VARCHAR(36) NOT NULL,
                    issue_type VARCHAR(32) NOT NULL,
                    description TEXT NOT NULL,
                    image_path TEXT NOT NULL,
                    latitude FLOAT NOT NULL,
                    longitude FLOAT NOT NULL,
                    location_source VARCHAR(16) NOT NULL DEFAULT 'manual',
                    ai_detected BOOLEAN NOT NULL DEFAULT 0,
                    user_confirmed_ai BOOLEAN,
                    ai_confidence FLOAT,
                    bounding_boxes JSON NOT NULL,
                    severity VARCHAR(16) NOT NULL DEFAULT 'medium',
                    severity_source VARCHAR(32) NOT NULL DEFAULT 'user_provided',
                    status VARCHAR(32) NOT NULL DEFAULT 'pending',
                    admin_notes TEXT,
                    reviewed_by VARCHAR(36),
                    reviewed_at DATETIME,
                    created_at DATETIME NOT NULL,
                    updated_at DATETIME NOT NULL
                )
                """
            )
        )

    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)
    citizen_id = uuid.uuid4()
    admin_id = uuid.uuid4()
    with TestingSession() as s:
        s.add_all(
            [
                Profile(id=citizen_id, full_name="Legacy Citizen", role="citizen"),
                Profile(id=admin_id, full_name="Legacy Admin", role="admin"),
            ]
        )
        s.commit()

    actor = {"user": AuthenticatedUser(citizen_id, "leg@test.local", "Legacy Citizen", "citizen")}
    app = create_app()
    app.dependency_overrides[get_db] = lambda: (yield from [TestingSession()])
    app.dependency_overrides[get_current_user] = lambda: actor["user"]
    app.dependency_overrides[get_storage_service] = lambda: FakeStorage()
    app.dependency_overrides[get_detector] = lambda: FakeDetector()

    client = TestClient(app)
    img = _jpeg_bytes()
    created = client.post(
        "/api/v1/reports",
        files={"file": ("w.jpg", img, "image/jpeg")},
        data={
            "issue_type": "waterlogging",
            "description": "Standing water on road before migration 003.",
            "area_name": "Mirpur",
            "latitude": "23.80",
            "longitude": "90.36",
            "location_source": "manual",
            "severity": "medium",
            "severity_source": "user_provided",
        },
    )
    assert created.status_code == 201
    assert created.json()["area_name"] is None
    report_id = created.json()["id"]

    me = client.get("/api/v1/reports/me?search=Standing")
    assert me.status_code == 200
    assert me.json()["total"] == 1

    actor["user"] = AuthenticatedUser(admin_id, "admin@test.local", "Legacy Admin", "admin")
    assert client.get("/api/v1/admin/reports").status_code == 200
    assert client.patch(f"/api/v1/admin/reports/{report_id}/status", json={"status": "verified"}).status_code == 200

    pub = client.get("/api/v1/reports/public?page_size=100")
    assert pub.status_code == 200
    assert pub.json()["total"] == 1
    assert pub.json()["items"][0]["area_name"] is None


def test_admin_lifecycle_audit_history_and_resolution_evidence(api_ctx: ApiTestContext) -> None:
    img = _jpeg_bytes()

    # Citizen creates a manual road_sign_damage report
    created = api_ctx.client.post(
        "/api/v1/reports",
        files={"file": ("sign.jpg", img, "image/jpeg")},
        data={
            "issue_type": "road_sign_damage",
            "description": "Stop sign knocked down at Dhanmondi 27 intersection.",
            "area_name": "Dhanmondi",
            "latitude": "23.7512",
            "longitude": "90.3778",
            "location_source": "manual",
            "severity": "high",
            "severity_source": "user_provided",
        },
    )
    assert created.status_code == 201
    report_id = created.json()["id"]

    # Citizen CANNOT upload resolution evidence or read admin analytics
    assert (
        api_ctx.client.post(
            f"/api/v1/admin/reports/{report_id}/resolution-evidence",
            files={"file": ("res.jpg", img, "image/jpeg")},
            data={"resolution_notes": "Citizen trying to spoof resolution."},
        ).status_code
        == 403
    )
    assert api_ctx.client.get("/api/v1/admin/analytics").status_code == 403

    # Another citizen CANNOT read report history
    api_ctx.set_actor(AuthenticatedUser(api_ctx.other_citizen_id, "c2@test.local", "Citizen Two", "citizen"))
    assert api_ctx.client.get(f"/api/v1/reports/{report_id}/history").status_code == 403

    # Admin enforces valid transitions & mandatory rejection reason
    api_ctx.set_actor(AuthenticatedUser(api_ctx.admin_id, "admin@test.local", "Admin", "admin"))

    # Cannot jump directly from pending -> resolved or upload evidence while pending
    invalid_jump = api_ctx.client.patch(
        f"/api/v1/admin/reports/{report_id}/status",
        json={"status": "resolved"},
    )
    assert invalid_jump.status_code == 409
    assert invalid_jump.json()["error"]["code"] == "INVALID_STATUS_TRANSITION"

    premature_ev = api_ctx.client.post(
        f"/api/v1/admin/reports/{report_id}/resolution-evidence",
        files={"file": ("res.jpg", img, "image/jpeg")},
        data={"resolution_notes": "Not yet verified"},
    )
    assert premature_ev.status_code == 409

    # Rejecting without a reason fails cleanly
    missing_reason = api_ctx.client.patch(
        f"/api/v1/admin/reports/{report_id}/status",
        json={"status": "rejected", "reason": "no"},
    )
    assert missing_reason.status_code == 400
    assert missing_reason.json()["error"]["code"] == "REJECTION_REASON_REQUIRED"

    # Valid transitions: pending -> under_review -> verified -> in_progress
    for next_st, reason in (
        ("under_review", "Opened for moderator inspection"),
        ("verified", "Confirmed downed stop sign"),
        ("in_progress", "Dispatched repair crew"),
    ):
        tr = api_ctx.client.patch(
            f"/api/v1/admin/reports/{report_id}/status",
            json={"status": next_st, "reason": reason},
        )
        assert tr.status_code == 200
        assert tr.json()["status"] == next_st

    # Invalid file bytes rejected on resolution evidence upload
    bad_ev = api_ctx.client.post(
        f"/api/v1/admin/reports/{report_id}/resolution-evidence",
        files={"file": ("fake.jpg", b"not-a-real-jpeg", "image/jpeg")},
        data={"resolution_notes": "Fake upload test"},
    )
    assert bad_ev.status_code == 400
    assert bad_ev.json()["error"]["code"] == "INVALID_IMAGE_TYPE"

    # Valid resolution evidence upload marks resolved and attaches signed URL
    good_ev = api_ctx.client.post(
        f"/api/v1/admin/reports/{report_id}/resolution-evidence",
        files={"file": ("fixed.jpg", img, "image/jpeg")},
        data={"resolution_notes": "Replaced stop sign post and concrete base.", "mark_resolved": "true"},
    )
    assert good_ev.status_code == 200
    ev_json = good_ev.json()
    assert ev_json["status"] == "resolved"
    assert ev_json["resolution_notes"] == "Replaced stop sign post and concrete base."
    assert ev_json["resolution_image_url"].startswith("https://storage.local/signed/resolutions/")
    assert len(ev_json["status_history"]) == 4
    assert [h["new_status"] for h in ev_json["status_history"]] == [
        "under_review",
        "verified",
        "in_progress",
        "resolved",
    ]
    assert ev_json["status_history"][0]["changed_by"] == str(api_ctx.admin_id)

    # Report owner sees signed resolution URL and history WITHOUT moderator UUIDs
    api_ctx.set_actor(AuthenticatedUser(api_ctx.citizen_id, "c1@test.local", "Citizen One", "citizen"))
    owner_detail = api_ctx.client.get(f"/api/v1/reports/{report_id}")
    assert owner_detail.status_code == 200
    assert owner_detail.json()["resolution_image_url"].startswith("https://storage.local/signed/resolutions/")
    assert owner_detail.json()["status_history"][0]["changed_by"] is None
    assert owner_detail.json()["status_history"][0]["changed_by_label"] == "Civic Moderator"

    owner_hist = api_ctx.client.get(f"/api/v1/reports/{report_id}/history")
    assert owner_hist.status_code == 200
    assert len(owner_hist.json()) == 4

    # Public endpoint NEVER exposes resolution_image_url, resolution_notes, or admin_notes
    pub = api_ctx.client.get("/api/v1/reports/public")
    assert pub.status_code == 200
    pub_item = pub.json()["items"][0]
    assert "resolution_image_url" not in pub_item
    assert "resolution_notes" not in pub_item
    assert "admin_notes" not in pub_item
    assert "user_id" not in pub_item

    # Admin analytics & severity filter reflect live DB state
    api_ctx.set_actor(AuthenticatedUser(api_ctx.admin_id, "admin@test.local", "Admin", "admin"))
    q_res = api_ctx.client.get("/api/v1/admin/reports?severity=high&status=resolved")
    assert q_res.status_code == 200
    assert q_res.json()["total"] == 1

    analytics = api_ctx.client.get("/api/v1/admin/analytics")
    assert analytics.status_code == 200
    a_json = analytics.json()
    assert a_json["total_reports"] == 1
    assert a_json["reports_by_status"]["resolved"] == 1
    assert a_json["reports_by_severity"]["high"] == 1
    assert a_json["reports_by_issue_type"]["road_sign_damage"] == 1
    assert a_json["area_distribution"][0]["area_name"] == "Dhanmondi"
    assert a_json["area_distribution"][0]["total"] == 1
    assert a_json["area_distribution"][0]["unresolved"] == 0
    assert len(a_json["recent_activity"]) == 1


def test_priority3_intelligence_and_notifications_flow(api_ctx: ApiTestContext) -> None:
    img = _jpeg_bytes()

    # Citizen One creates a pothole report in Mirpur and a separate rejected one nearby
    r1 = api_ctx.client.post(
        "/api/v1/reports",
        files={"file": ("p1.jpg", img, "image/jpeg")},
        data={
            "issue_type": "pothole",
            "description": "Large pothole near Mirpur 10 roundabout.",
            "area_name": "Mirpur 10",
            "latitude": "23.8069",
            "longitude": "90.3687",
            "location_source": "manual",
            "severity": "high",
        },
    )
    assert r1.status_code == 201
    r1_json = r1.json()
    report_id = r1_json["id"]
    assert r1_json["priority"]["source"] == "rule_based"
    assert r1_json["priority"]["score"] >= 60

    r_rejected = api_ctx.client.post(
        "/api/v1/reports",
        files={"file": ("p2.jpg", img, "image/jpeg")},
        data={
            "issue_type": "pothole",
            "description": "Duplicate blurry test photo near Mirpur 10.",
            "area_name": "Mirpur 10",
            "latitude": "23.8070",
            "longitude": "90.3688",
            "location_source": "manual",
            "severity": "low",
        },
    )
    assert r_rejected.status_code == 201
    rejected_id = r_rejected.json()["id"]

    # Reject the blurry report and verify pending -> under_review -> verified for r1
    api_ctx.set_actor(AuthenticatedUser(api_ctx.admin_id, "admin@test.local", "Admin", "admin"))
    rej = api_ctx.client.patch(
        f"/api/v1/admin/reports/{rejected_id}/status",
        json={"status": "rejected", "reason": "Image too blurry to verify road hazard."},
    )
    assert rej.status_code == 200

    # Unverified report cannot receive public community verification
    api_ctx.set_actor(AuthenticatedUser(api_ctx.other_citizen_id, "c2@test.local", "Citizen Two", "citizen"))
    blocked_ver = api_ctx.client.post(f"/api/v1/reports/{report_id}/verify")
    assert blocked_ver.status_code == 409

    # Transition r1 to verified -> triggers in-app notification for Citizen One
    api_ctx.set_actor(AuthenticatedUser(api_ctx.admin_id, "admin@test.local", "Admin", "admin"))
    for st, reason in (("under_review", "Reviewing hazard report."), ("verified", "Confirmed pothole hazard.")):
        res = api_ctx.client.patch(
            f"/api/v1/admin/reports/{report_id}/status",
            json={"status": st, "reason": reason},
        )
        assert res.status_code == 200

    # Duplicate check by Citizen Two finds r1 within 200m, excludes rejected report and exposes zero PII
    api_ctx.set_actor(AuthenticatedUser(api_ctx.other_citizen_id, "c2@test.local", "Citizen Two", "citizen"))
    dup = api_ctx.client.get(
        "/api/v1/reports/check-duplicates?issue_type=pothole&lat=23.80695&lng=90.36875&radius_m=200"
    )
    assert dup.status_code == 200
    matches = dup.json()["matches"]
    assert len(matches) == 1
    assert matches[0]["id"] == report_id
    assert "user_id" not in matches[0]
    assert "image_url" not in matches[0]

    # Community verification: Citizen Two verifies, duplicate vote fails with 409, Citizen One also verifies
    v1 = api_ctx.client.post(f"/api/v1/reports/{report_id}/verify")
    assert v1.status_code == 200
    assert v1.json() == {"report_id": report_id, "verification_count": 1, "viewer_verified": True}

    v_dup = api_ctx.client.post(f"/api/v1/reports/{report_id}/verify")
    assert v_dup.status_code == 409
    assert v_dup.json()["error"]["code"] == "ALREADY_VERIFIED"

    api_ctx.set_actor(AuthenticatedUser(api_ctx.citizen_id, "c1@test.local", "Citizen One", "citizen"))
    v2 = api_ctx.client.post(f"/api/v1/reports/{report_id}/verify")
    assert v2.status_code == 200
    assert v2.json()["verification_count"] == 2

    # Citizen Two removes verification -> count decrements to 1
    api_ctx.set_actor(AuthenticatedUser(api_ctx.other_citizen_id, "c2@test.local", "Citizen Two", "citizen"))
    v_del = api_ctx.client.delete(f"/api/v1/reports/{report_id}/verify")
    assert v_del.status_code == 200
    assert v_del.json() == {"report_id": report_id, "verification_count": 1, "viewer_verified": False}

    # Public map response reflects verification_count and rule-based priority
    pub = api_ctx.client.get("/api/v1/reports/public")
    assert pub.status_code == 200
    pub_item = pub.json()["items"][0]
    assert pub_item["verification_count"] == 1
    assert pub_item["viewer_verified"] is False
    assert pub_item["priority"]["source"] == "rule_based"

    # Area health endpoint aggregates approved reports transparently without rejected/pending noise
    health = api_ctx.client.get("/api/v1/public/area-health")
    assert health.status_code == 200
    h_json = health.json()
    assert len(h_json["items"]) == 1
    assert h_json["items"][0]["area_name"] == "Mirpur 10"
    assert h_json["items"][0]["active_issues"] == 1
    assert h_json["items"][0]["resolved_issues"] == 0
    assert h_json["items"][0]["health_label"] == "Watch"
    assert "not an official municipal" in h_json["disclaimer"].lower()

    # Citizen Two cannot read/mark Citizen One's notifications
    other_notifs = api_ctx.client.get("/api/v1/notifications")
    assert other_notifs.status_code == 200
    assert other_notifs.json()["total"] == 0

    # Citizen One sees notifications for r1 and rejected report (3 transitions total: r_rejected rejected + r1 under_review & verified)
    api_ctx.set_actor(AuthenticatedUser(api_ctx.citizen_id, "c1@test.local", "Citizen One", "citizen"))
    c1_notifs = api_ctx.client.get("/api/v1/notifications")
    assert c1_notifs.status_code == 200
    n_data = c1_notifs.json()
    assert n_data["unread_count"] == 3
    first_notif_id = n_data["items"][0]["id"]

    # Another user trying to mark Citizen One's notification gets 403
    api_ctx.set_actor(AuthenticatedUser(api_ctx.other_citizen_id, "c2@test.local", "Citizen Two", "citizen"))
    forbidden_mark = api_ctx.client.patch(f"/api/v1/notifications/{first_notif_id}/read")
    assert forbidden_mark.status_code == 403

    # Owner marks one read, then marks all read
    api_ctx.set_actor(AuthenticatedUser(api_ctx.citizen_id, "c1@test.local", "Citizen One", "citizen"))
    mark_one = api_ctx.client.patch(f"/api/v1/notifications/{first_notif_id}/read")
    assert mark_one.status_code == 200
    assert mark_one.json()["is_read"] is True

    mark_all = api_ctx.client.post("/api/v1/notifications/read-all")
    assert mark_all.status_code == 200
    after_all = api_ctx.client.get("/api/v1/notifications")
    assert after_all.json()["unread_count"] == 0


def test_duplicate_check_hides_pending_details_and_scrubs_pii(api_ctx: ApiTestContext) -> None:
    img = _jpeg_bytes()
    created = api_ctx.client.post(
        "/api/v1/reports",
        files={"file": ("p.jpg", img, "image/jpeg")},
        data={
            "issue_type": "pothole",
            "description": "Call +8801712345678 or email citizen@example.com about this pothole.",
            "area_name": "Gulshan 1",
            "latitude": "23.7808",
            "longitude": "90.4161",
            "location_source": "manual",
            "severity": "medium",
        },
    )
    assert created.status_code == 201
    report_id = created.json()["id"]

    # Unmoderated report must NOT appear in matches; only aggregate pending count is returned.
    api_ctx.set_actor(AuthenticatedUser(api_ctx.other_citizen_id, "c2@test.local", "Citizen Two", "citizen"))
    dup_pending = api_ctx.client.get(
        "/api/v1/reports/check-duplicates?issue_type=pothole&lat=23.7808&lng=90.4161&radius_m=150"
    )
    assert dup_pending.status_code == 200
    assert dup_pending.json()["matches"] == []
    assert dup_pending.json()["pending_nearby_count"] == 1

    # Once verified by admin, duplicate check returns match with PII scrubbed.
    api_ctx.set_actor(AuthenticatedUser(api_ctx.admin_id, "admin@test.local", "Admin", "admin"))
    api_ctx.client.patch(f"/api/v1/admin/reports/{report_id}/status", json={"status": "verified"})

    api_ctx.set_actor(AuthenticatedUser(api_ctx.other_citizen_id, "c2@test.local", "Citizen Two", "citizen"))
    dup_verified = api_ctx.client.get(
        "/api/v1/reports/check-duplicates?issue_type=pothole&lat=23.7808&lng=90.4161&radius_m=150"
    )
    assert dup_verified.status_code == 200
    assert dup_verified.json()["pending_nearby_count"] == 0
    matches = dup_verified.json()["matches"]
    assert len(matches) == 1
    assert "01712345678" not in matches[0]["description_excerpt"]
    assert "citizen@example.com" not in matches[0]["description_excerpt"]
    assert "[redacted-phone]" in matches[0]["description_excerpt"]
    assert "[redacted-email]" in matches[0]["description_excerpt"]


def test_public_stats_excludes_pending_and_rejected_and_public_detail_works(api_ctx: ApiTestContext) -> None:
    img = _jpeg_bytes()
    ids: list[str] = []
    for idx in range(5):
        res = api_ctx.client.post(
            "/api/v1/reports",
            files={"file": (f"r{idx}.jpg", img, "image/jpeg")},
            data={
                "issue_type": "garbage",
                "description": f"Garbage pile 100% blocked #{idx} contact user{idx}@test.org",
                "area_name": "Banani_11",
                "latitude": "23.79",
                "longitude": "90.40",
                "location_source": "manual",
                "severity": "medium",
            },
        )
        assert res.status_code == 201
        ids.append(res.json()["id"])

    api_ctx.set_actor(AuthenticatedUser(api_ctx.admin_id, "admin@test.local", "Admin", "admin"))
    # ids[0] stays pending; ids[1] rejected; ids[2] verified; ids[3] in_progress; ids[4] resolved
    api_ctx.client.patch(
        f"/api/v1/admin/reports/{ids[1]}/status",
        json={"status": "rejected", "reason": "Duplicate test submission."},
    )
    api_ctx.client.patch(f"/api/v1/admin/reports/{ids[2]}/status", json={"status": "verified"})
    api_ctx.client.patch(f"/api/v1/admin/reports/{ids[3]}/status", json={"status": "verified"})
    api_ctx.client.patch(f"/api/v1/admin/reports/{ids[3]}/status", json={"status": "in_progress"})
    api_ctx.client.patch(f"/api/v1/admin/reports/{ids[4]}/status", json={"status": "verified"})
    api_ctx.client.patch(f"/api/v1/admin/reports/{ids[4]}/status", json={"status": "resolved"})

    stats = api_ctx.client.get("/api/v1/public/stats").json()
    assert stats == {"total_reports": 3, "verified_reports": 2, "resolved_reports": 1}

    # Public detail works for verified/resolved reports without PII, returns 404 for pending/rejected
    pub_detail = api_ctx.client.get(f"/api/v1/reports/public/{ids[2]}")
    assert pub_detail.status_code == 200
    assert "[redacted-email]" in pub_detail.json()["description"]
    assert "image_url" not in pub_detail.json()
    assert api_ctx.client.get(f"/api/v1/reports/public/{ids[0]}").status_code == 404
    assert api_ctx.client.get(f"/api/v1/reports/public/{ids[1]}").status_code == 404

    # Escaped LIKE search: literal "100%" matches, "%" alone does not match unrelated descriptions
    like_res = api_ctx.client.get("/api/v1/reports/public?search=100%25")
    assert like_res.status_code == 200
    assert like_res.json()["total"] == 3


def test_reopen_clears_resolution_evidence_and_cleans_orphans(api_ctx: ApiTestContext) -> None:
    img = _jpeg_bytes()
    created = api_ctx.client.post(
        "/api/v1/reports",
        files={"file": ("s.jpg", img, "image/jpeg")},
        data={
            "issue_type": "pothole",
            "description": "Pothole lifecycle reopen verification test.",
            "latitude": "23.78",
            "longitude": "90.40",
            "location_source": "manual",
            "severity": "medium",
        },
    )
    report_id = created.json()["id"]

    api_ctx.set_actor(AuthenticatedUser(api_ctx.admin_id, "admin@test.local", "Admin", "admin"))
    api_ctx.client.patch(f"/api/v1/admin/reports/{report_id}/status", json={"status": "verified"})

    # Attaching evidence with mark_resolved=false must NOT set resolved_at
    ev_pending = api_ctx.client.post(
        f"/api/v1/admin/reports/{report_id}/resolution-evidence",
        files={"file": ("prep.jpg", img, "image/jpeg")},
        data={"resolution_notes": "Initial crew inspection photo.", "mark_resolved": "false"},
    )
    assert ev_pending.status_code == 200
    assert ev_pending.json()["status"] == "verified"
    assert ev_pending.json()["resolved_at"] is None
    assert ev_pending.json()["resolution_image_url"] is None

    # Resolving sets resolved_at and exposes evidence; old resolution upload is cleaned up
    ev_resolved = api_ctx.client.post(
        f"/api/v1/admin/reports/{report_id}/resolution-evidence",
        files={"file": ("done.jpg", img, "image/jpeg")},
        data={"resolution_notes": "Completed asphalt patching.", "mark_resolved": "true"},
    )
    assert ev_resolved.status_code == 200
    assert ev_resolved.json()["status"] == "resolved"
    assert ev_resolved.json()["resolved_at"] is not None
    assert ev_resolved.json()["resolution_image_url"] is not None
    res_keys = [k for k in api_ctx.storage.objects if k.startswith(f"resolutions/{report_id}/")]
    assert len(res_keys) == 1

    # Reopening from resolved -> under_review clears resolved_at/notes and deletes old resolution file
    reopened = api_ctx.client.patch(
        f"/api/v1/admin/reports/{report_id}/status",
        json={"status": "under_review", "reason": "Reopened after citizen feedback."},
    )
    assert reopened.status_code == 200
    assert reopened.json()["status"] == "under_review"
    assert reopened.json()["resolved_at"] is None
    assert reopened.json()["resolution_notes"] is None
    assert reopened.json()["resolution_image_url"] is None
    res_keys_after = [k for k in api_ctx.storage.objects if k.startswith(f"resolutions/{report_id}/")]
    assert len(res_keys_after) == 0


def test_optional_user_propagates_auth_config_error_and_safe_validation_422(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.core.config import get_settings

    monkeypatch.setenv("SUPABASE_URL", "")
    monkeypatch.setenv("SUPABASE_JWKS_URL", "")
    monkeypatch.setenv("SUPABASE_JWT_ISSUER", "")
    get_settings.cache_clear()

    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)

    app = create_app()
    app.dependency_overrides[get_db] = lambda: (yield from [TestingSession()])
    client = TestClient(app)

    # Supplying a syntactically valid Bearer JWT when auth config is broken must fail loudly (500 AUTH_CONFIG_ERROR)
    import jwt as pyjwt

    tok = pyjwt.encode({"sub": str(uuid.uuid4())}, "test-secret-at-least-32-bytes-long", algorithm="HS256")
    res = client.get("/api/v1/reports/public", headers={"Authorization": f"Bearer {tok}"})
    assert res.status_code == 500
    assert res.json()["error"]["code"] == "AUTH_CONFIG_ERROR"
    assert "x-request-id" in res.headers

    # Binary payload for a Form field triggers RequestValidationError with bytes input -> must return 422, not 500
    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
        uuid.uuid4(), "u@test.local", "User", "citizen"
    )
    bad_body = client.post(
        "/api/v1/reports",
        files={"file": ("p.jpg", _jpeg_bytes(), "image/jpeg"), "description": ("d", b"\x80\x81", "application/octet-stream")},
        data={"issue_type": "pothole", "latitude": "23.78", "longitude": "90.40"},
    )
    assert bad_body.status_code == 422
    assert bad_body.json()["error"]["code"] == "VALIDATION_ERROR"
    get_settings.cache_clear()


def test_production_disables_openapi_docs(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.core.config import get_settings

    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.delenv("ENABLE_API_DOCS", raising=False)
    get_settings.cache_clear()
    prod_app = create_app()
    client = TestClient(prod_app)
    assert client.get("/docs").status_code == 404
    assert client.get("/openapi.json").status_code == 404
    get_settings.cache_clear()


def test_multi_category_vision_screening_and_report_provenance(api_ctx: ApiTestContext) -> None:
    img = _jpeg_bytes()

    # Screen a non-pothole category via /api/v1/detection/screen and attach log to report
    screen_res = api_ctx.client.post(
        "/api/v1/detection/screen",
        files={"file": ("flood.jpg", img, "image/jpeg")},
        data={"issue_type": "waterlogging"},
    )
    assert screen_res.status_code == 200
    log_id = screen_res.json()["detection_log_id"]

    rep = api_ctx.client.post(
        "/api/v1/reports",
        files={"file": ("flood.jpg", img, "image/jpeg")},
        data={
            "issue_type": "waterlogging",
            "description": "Severe stormwater pooling across two lanes.",
            "latitude": "23.78",
            "longitude": "90.40",
            "location_source": "manual",
            "severity": "low",
            "severity_source": "heuristic_bbox",
            "detection_log_id": log_id,
            "user_confirmed_ai": "true",
        },
    )
    assert rep.status_code == 201
    assert rep.json()["issue_type"] == "waterlogging"
    assert rep.json()["ai_detected"] is True
    assert rep.json()["severity"] == "high"
    assert rep.json()["severity_source"] == "heuristic_bbox"
    assert rep.json()["jurisdiction"]["code"] in ("dncc", "dscc", "unknown")
    assert rep.json()["assigned_department"]["label_en"] == "Drainage & Waterlogging"
    assert rep.json()["assigned_department"]["source"] == "rule_based"


def test_public_config_endpoint_reflects_ai_screening_flag(
    api_ctx: ApiTestContext,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app.core.config import get_settings

    monkeypatch.setenv("DETECTION_PROVIDER", "onnx")
    monkeypatch.setenv("GEMINI_API_KEY", "")
    get_settings.cache_clear()
    res_off = api_ctx.client.get("/api/v1/config")
    assert res_off.status_code == 200
    assert res_off.json() == {"ai_screening_enabled": False}

    monkeypatch.setenv("DETECTION_PROVIDER", "llm_with_onnx_fallback")
    monkeypatch.setenv("GEMINI_API_KEY", "test-key-value")
    get_settings.cache_clear()
    res_on = api_ctx.client.get("/api/v1/config")
    assert res_on.status_code == 200
    assert res_on.json() == {"ai_screening_enabled": True}
    get_settings.cache_clear()


def test_contribution_points_come_only_from_real_activity(api_ctx: ApiTestContext) -> None:
    img = _jpeg_bytes()

    citizen = AuthenticatedUser(api_ctx.citizen_id, "c1@test.local", "Citizen One", "citizen")
    other = AuthenticatedUser(api_ctx.other_citizen_id, "c2@test.local", "Citizen Two", "citizen")
    admin = AuthenticatedUser(api_ctx.admin_id, "admin@test.local", "Admin", "admin")

    api_ctx.set_actor(citizen)
    empty = api_ctx.client.get("/api/v1/me/contributions")
    assert empty.status_code == 200
    empty_json = empty.json()
    assert empty_json["points"] == 0
    assert empty_json["level"]["code"] == "new_voice"
    assert empty_json["progress_pct"] == 0
    assert empty_json["award_rules"] == {"submitted": 10, "verified": 25, "confirmation": 5}
    assert all(not badge["earned"] for badge in empty_json["badges"])

    created = api_ctx.client.post(
        "/api/v1/reports",
        files={"file": ("waste.jpg", img, "image/jpeg")},
        data={
            "issue_type": "garbage",
            "description": "Overflowing bin blocking the footpath.",
            "latitude": "23.7808",
            "longitude": "90.4071",
            "location_source": "manual",
            "severity": "medium",
            "severity_source": "user_provided",
        },
    )
    assert created.status_code == 201
    report_id = created.json()["id"]

    after_submit = api_ctx.client.get("/api/v1/me/contributions").json()
    assert after_submit["points"] == 10
    assert after_submit["breakdown"][0]["count"] == 1
    assert after_submit["badges"][0]["code"] == "first_report"
    assert after_submit["badges"][0]["earned"] is True

    # Civil servant verification adds the quality bonus.
    api_ctx.set_actor(admin)
    verified = api_ctx.client.patch(
        f"/api/v1/admin/reports/{report_id}/status",
        json={"status": "verified", "admin_notes": "Confirmed waste pile."},
    )
    assert verified.status_code == 200

    api_ctx.set_actor(citizen)
    after_verify = api_ctx.client.get("/api/v1/me/contributions").json()
    assert after_verify["points"] == 35
    assert after_verify["breakdown"][1]["count"] == 1

    # A citizen confirming their own report must not earn confirmation points.
    own_confirm = api_ctx.client.post(f"/api/v1/reports/{report_id}/verify")
    assert own_confirm.status_code == 200
    still_35 = api_ctx.client.get("/api/v1/me/contributions").json()
    assert still_35["points"] == 35

    # Another citizen's confirmation does earn points for that citizen.
    api_ctx.set_actor(other)
    api_ctx.client.post(f"/api/v1/reports/{report_id}/verify")
    other_points = api_ctx.client.get("/api/v1/me/contributions").json()
    assert other_points["points"] == 5
    assert other_points["breakdown"][2]["count"] == 1
