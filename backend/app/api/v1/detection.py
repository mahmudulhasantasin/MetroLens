"""Server-side Vision LLM (with ONNX fallback) civic hazard detection router."""

from __future__ import annotations

from fastapi import APIRouter, Depends, File, Form, Request, UploadFile
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.core.rate_limit import limiter
from app.core.security import AuthenticatedUser, get_current_user
from app.db.models import DetectionLog
from app.db.session import get_db
from app.schemas.detection import PotholeDetectionResponse
from app.schemas.report import IssueType
from app.services.detection import PotholeDetector, get_detector
from app.services.image_validator import read_and_validate_image

router = APIRouter(prefix="/detection", tags=["detection"])


async def _run_hazard_screening(
    file: UploadFile,
    issue_type: IssueType,
    user: AuthenticatedUser,
    settings: Settings,
    detector: PotholeDetector,
    db: Session,
) -> PotholeDetectionResponse:
    validated = await read_and_validate_image(file, settings.max_upload_bytes)
    active_model_name = settings.gemini_model if (settings.detection_provider != "onnx" and settings.gemini_api_key.strip()) else settings.model_name
    active_model_version = (
        f"google/{settings.gemini_model}"
        if (settings.detection_provider != "onnx" and settings.gemini_api_key.strip())
        else settings.model_version
    )

    try:
        if hasattr(detector, "detect_hazard"):
            result = await detector.detect_hazard(
                validated.rgb_image,
                issue_type=issue_type,
                clean_bytes=validated.clean_bytes,
                mime_type=validated.mime_type,
            )
        else:
            result = await detector.detect(validated.rgb_image)
    except AppError as exc:
        log_status = "timeout" if exc.code == "INFERENCE_TIMEOUT" else "error"
        db.add(
            DetectionLog(
                user_id=user.user_id,
                model_name=active_model_name,
                model_version=active_model_version,
                inference_duration_ms=0,
                max_confidence=None,
                detection_count=0,
                detections=[],
                image_width=validated.width,
                image_height=validated.height,
                image_mime_type=validated.mime_type,
                status=log_status,
                error_code=exc.code,
            )
        )
        db.commit()
        raise
    finally:
        validated.rgb_image.close()

    used_model = result.model_name or settings.model_name
    used_version = result.model_version or settings.model_version
    max_conf = max((d.confidence for d in result.detections), default=None)
    serialized_detections = [d.model_dump() for d in result.detections]

    log = DetectionLog(
        user_id=user.user_id,
        model_name=used_model,
        model_version=used_version,
        inference_duration_ms=result.inference_time_ms,
        max_confidence=max_conf,
        detection_count=len(result.detections),
        detections=serialized_detections,
        image_width=validated.width,
        image_height=validated.height,
        image_mime_type=validated.mime_type,
        status="success",
    )
    db.add(log)
    db.commit()
    db.refresh(log)

    return PotholeDetectionResponse(
        success=True,
        detection_log_id=log.id,
        provider=result.provider,
        model=used_model,
        model_version=used_version,
        inference_time_ms=result.inference_time_ms,
        image_width=validated.width,
        image_height=validated.height,
        suggested_issue_type=result.suggested_issue_type,
        advisory_summary=result.advisory_summary,
        heuristic_severity=result.heuristic_severity,
        detections=result.detections,
    )


@router.post("/potholes", response_model=PotholeDetectionResponse)
@limiter.limit("12/minute")
async def detect_potholes(
    request: Request,
    file: UploadFile = File(...),
    issue_type: IssueType = Form("pothole"),
    user: AuthenticatedUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
    detector: PotholeDetector = Depends(get_detector),
    db: Session = Depends(get_db),
) -> PotholeDetectionResponse:
    del request
    return await _run_hazard_screening(file, issue_type, user, settings, detector, db)


@router.post("/screen", response_model=PotholeDetectionResponse)
@limiter.limit("12/minute")
async def screen_civic_hazard(
    request: Request,
    file: UploadFile = File(...),
    issue_type: IssueType = Form("pothole"),
    user: AuthenticatedUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
    detector: PotholeDetector = Depends(get_detector),
    db: Session = Depends(get_db),
) -> PotholeDetectionResponse:
    del request
    return await _run_hazard_screening(file, issue_type, user, settings, detector, db)
