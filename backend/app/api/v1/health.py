"""Liveness and readiness endpoints for Render Free and container probes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, status
from fastapi.responses import JSONResponse

from app.core.config import Settings, get_settings
from app.db.session import check_db_health
from app.services.detection import PotholeDetector, get_detector

router = APIRouter(tags=["health"])


@router.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "metrolens-api"}


def _readiness_payload(settings: Settings, detector: PotholeDetector) -> tuple[int, dict]:
    db_ok = check_db_health()
    model_ok = detector.is_loaded
    ready = db_ok and model_ok
    code = status.HTTP_200_OK if ready else status.HTTP_503_SERVICE_UNAVAILABLE
    return code, {
        "status": "ready" if ready else "not_ready",
        "database": "connected" if db_ok else "unavailable",
        "model_loaded": model_ok,
        "model_name": settings.model_name,
        "model_version": settings.model_version,
    }


@router.get("/ready")
def ready_check(
    settings: Settings = Depends(get_settings),
    detector: PotholeDetector = Depends(get_detector),
) -> JSONResponse:
    code, body = _readiness_payload(settings, detector)
    return JSONResponse(status_code=code, content=body)


@router.get("/health/ready")
def health_ready_check(
    settings: Settings = Depends(get_settings),
    detector: PotholeDetector = Depends(get_detector),
) -> JSONResponse:
    code, body = _readiness_payload(settings, detector)
    return JSONResponse(status_code=code, content=body)
