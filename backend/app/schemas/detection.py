"""AI detection request/response schemas."""

from __future__ import annotations

import uuid
from typing import Literal

from pydantic import BaseModel, Field


class BoundingBox(BaseModel):
    x1: int = Field(ge=0)
    y1: int = Field(ge=0)
    x2: int = Field(ge=0)
    y2: int = Field(ge=0)


class DetectionItem(BaseModel):
    class_name: str
    confidence: float = Field(ge=0.0, le=1.0)
    bbox: BoundingBox


class PotholeDetectionResponse(BaseModel):
    success: bool = True
    detection_log_id: uuid.UUID
    provider: Literal["onnx", "gemini"] = "onnx"
    model: str
    model_version: str
    inference_time_ms: int = Field(ge=0)
    image_width: int = Field(gt=0)
    image_height: int = Field(gt=0)
    suggested_issue_type: str | None = None
    advisory_summary: str | None = None
    heuristic_severity: Literal["low", "medium", "high"] | None = None
    severity_note: str = (
        "Heuristic estimate based on detected bounding-box area ratio, not an AI severity prediction."
    )
    detections: list[DetectionItem] = Field(default_factory=list)
