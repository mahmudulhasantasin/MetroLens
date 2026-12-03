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

from app.core.security import AuthenticatedUser, get_current_user
from app.db.models import Base, Profile
from app.db.session import get_db
from app.main import create_app
from app.schemas.detection import BoundingBox, DetectionItem
from app.services.detection import InferenceResult, get_detector
from app.services.storage import get_storage_service


class FakeStorage:
    def __init__(self) -> None:
        self.objects: dict[str, bytes] = {}

    def upload_report_image(self, user_id: uuid.UUID, clean_bytes: bytes, extension: str, mime_type: str) -> str:
        del mime_type
        key = f"reports/{user_id}/{uuid.uuid4()}{extension}"
        self.objects[key] = clean_bytes
        return key

    def create_signed_url(self, object_path: str, expires_in: int = 300) -> str:
        return f"https://storage.local/signed/{object_path}?ttl={expires_in}"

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
    set_actor: callable


@pytest.fixture()
def api_ctx() -> ApiTestContext:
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
    app.dependency_overrides[get_storage_service] = lambda: fake_storage
    app.dependency_overrides[get_detector] = lambda: fake_detector

    client = TestClient(app)
    return ApiTestContext(
        client=client,
        citizen_id=citizen_id,
        other_citizen_id=other_citizen_id,
        admin_id=admin_id,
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
