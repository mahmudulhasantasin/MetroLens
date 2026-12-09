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
    onnx_ok = detector.is_loaded
    llm_ok = bool(settings.gemini_api_key.strip())
    detector_ready = getattr(detector, "is_ready", onnx_ok)
    ready = db_ok and detector_ready
    code = status.HTTP_200_OK if ready else status.HTTP_503_SERVICE_UNAVAILABLE
    active_model = settings.gemini_model if (settings.detection_provider != "onnx" and llm_ok) else settings.model_name
    active_version = (
        f"google/{settings.gemini_model}"
        if (settings.detection_provider != "onnx" and llm_ok)
        else settings.model_version
    )
    return code, {
        "status": "ready" if ready else "not_ready",
        "database": "connected" if db_ok else "unavailable",
        "detection_provider": settings.detection_provider,
        "llm_configured": llm_ok,
        "model_loaded": bool(detector_ready),
        "onnx_loaded": onnx_ok,
        "model_name": active_model,
        "model_version": active_version,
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
