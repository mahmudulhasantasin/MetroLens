"""Versioned /api/v1 router aggregator."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.v1 import admin, auth, contributions, detection, notifications, reports
from app.core.config import Settings, get_settings

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(auth.router)
api_router.include_router(detection.router)
api_router.include_router(reports.router)
api_router.include_router(contributions.router)
api_router.include_router(admin.router)
api_router.include_router(notifications.router)


@api_router.get("/config", tags=["config"])
def get_public_config(settings: Settings = Depends(get_settings)) -> dict[str, bool]:
    """Return non-secret public runtime feature flags."""
    ai_enabled = settings.detection_provider != "onnx" and bool(settings.gemini_api_key.strip())
    return {"ai_screening_enabled": ai_enabled}
