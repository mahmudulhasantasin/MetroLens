"""Direct Google Gemini Vision LLM client for multi-category civic hazard screening."""

from __future__ import annotations

import asyncio
import base64
import json
import logging
import time
from dataclasses import dataclass

import httpx
from fastapi import status

from app.core.config import Settings
from app.core.errors import AppError
from app.schemas.detection import BoundingBox, DetectionItem

logger = logging.getLogger(__name__)

VALID_ISSUE_TYPES = (
    "pothole",
    "waterlogging",
    "garbage",
    "broken_streetlight",
    "damaged_sidewalk",
    "road_sign_damage",
    "other",
)

_RESPONSE_SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "hazard_present": {"type": "BOOLEAN"},
        "detected_issue_type": {
            "type": "STRING",
            "enum": [*VALID_ISSUE_TYPES, "none"],
        },
        "summary": {"type": "STRING"},
        "detections": {
            "type": "ARRAY",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "label": {
                        "type": "STRING",
                        "enum": list(VALID_ISSUE_TYPES),
                    },
                    "confidence": {"type": "NUMBER"},
                    "box_2d": {
                        "type": "ARRAY",
                        "items": {"type": "INTEGER"},
                    },
                },
                "required": ["label", "confidence", "box_2d"],
            },
        },
    },
    "required": ["hazard_present", "detected_issue_type", "summary", "detections"],
}


@dataclass(frozen=True)
class VisionLlmResult:
    detections: list[DetectionItem]
    suggested_issue_type: str | None
    advisory_summary: str | None
    inference_time_ms: int
    model_name: str
    model_version: str


def _normalize_label(raw: str, fallback: str) -> str:
    cleaned = raw.strip().lower().replace("-", "_").replace(" ", "_")
    if cleaned in VALID_ISSUE_TYPES:
        return cleaned
    return fallback if fallback in VALID_ISSUE_TYPES else "other"


def parse_gemini_vision_payload(
    raw_json_text: str,
    *,
    orig_w: int,
    orig_h: int,
    expected_issue_type: str,
) -> tuple[list[DetectionItem], str | None, str | None]:
    """Parse structured Gemini Vision JSON and convert 0..1000 [ymin,xmin,ymax,xmax] boxes to pixels."""
    data = json.loads(raw_json_text)
    if not isinstance(data, dict):
        raise ValueError("Vision LLM response JSON must be an object.")

    hazard_present = bool(data.get("hazard_present", False))
    raw_suggested = str(data.get("detected_issue_type") or "none").strip().lower()
    suggested_type = raw_suggested if raw_suggested in VALID_ISSUE_TYPES else None
    summary_raw = str(data.get("summary") or "").strip()
    summary = summary_raw[:280] if summary_raw else None

    if not hazard_present or raw_suggested == "none":
        return [], None, summary

    items: list[DetectionItem] = []
    raw_dets = data.get("detections") or []
    if isinstance(raw_dets, list):
        for entry in raw_dets[:15]:
            if not isinstance(entry, dict):
                continue
            box = entry.get("box_2d")
            if not isinstance(box, list) or len(box) != 4:
                continue
            try:
                ymin, xmin, ymax, xmax = (float(box[0]), float(box[1]), float(box[2]), float(box[3]))
                conf = float(entry.get("confidence", 0.7))
            except (TypeError, ValueError):
                continue

            if conf < 0.25:
                continue

            # Clamp 0..1000 normalized Gemini box coordinates into image pixels.
            y1 = int(max(0, min(orig_h, round((ymin / 1000.0) * orig_h))))
            x1 = int(max(0, min(orig_w, round((xmin / 1000.0) * orig_w))))
            y2 = int(max(0, min(orig_h, round((ymax / 1000.0) * orig_h))))
            x2 = int(max(0, min(orig_w, round((xmax / 1000.0) * orig_w))))
            if x2 <= x1 or y2 <= y1:
                continue

            label = _normalize_label(
                str(entry.get("label") or ""),
                suggested_type or expected_issue_type,
            )
            items.append(
                DetectionItem(
                    class_name=label,
                    confidence=round(min(1.0, max(0.0, conf)), 4),
                    bbox=BoundingBox(x1=x1, y1=y1, x2=x2, y2=y2),
                )
            )

    items.sort(key=lambda d: d.confidence, reverse=True)
    return items, suggested_type, summary


async def screen_image_with_gemini(
    *,
    image_bytes: bytes,
    mime_type: str,
    orig_w: int,
    orig_h: int,
    expected_issue_type: str,
    settings: Settings,
) -> VisionLlmResult:
    """Call Google Gemini Vision API with structured JSON output for civic hazard screening."""
    api_key = settings.gemini_api_key.strip()
    if not api_key:
        raise AppError(
            "LLM_NOT_CONFIGURED",
            "GEMINI_API_KEY is not configured for direct Vision LLM screening.",
            status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    prompt = (
        "You are an advisory civic road and street hazard inspector. "
        f"The citizen selected category '{expected_issue_type}', though another valid civic hazard may be present. "
        "Inspect the photo carefully. Valid categories are: "
        "pothole (road craters, asphalt collapse, deep cracks), "
        "waterlogging (flooded road, standing stormwater, blocked drain), "
        "garbage (roadside waste piles, illegal dumping, overflowing bins), "
        "broken_streetlight (damaged, fallen, or broken public street lamp), "
        "damaged_sidewalk (broken footpath slabs, open utility pits, obstructed walkway), "
        "road_sign_damage (bent, broken, fallen, or unreadable traffic sign), "
        "other (other public infrastructure hazard). "
        "If no civic hazard is visible (e.g. clean road, indoor scene, unrelated object), set hazard_present=false, "
        "detected_issue_type='none', and detections=[]. "
        "For each visible hazard, return a tight 2D bounding box in [ymin, xmin, ymax, xmax] scaled 0 to 1000, "
        "and an advisory visual confidence between 0.0 and 1.0. "
        "Keep summary to 1 concise factual sentence without claiming engineering severity."
    )

    encoded = base64.b64encode(image_bytes).decode("ascii")
    payload = {
        "contents": [
            {
                "parts": [
                    {"text": prompt},
                    {"inline_data": {"mime_type": mime_type, "data": encoded}},
                ]
            }
        ],
        "generationConfig": {
            "temperature": 0.1,
            "responseMimeType": "application/json",
            "responseSchema": _RESPONSE_SCHEMA,
        },
    }

    url = f"{settings.gemini_api_base_url.rstrip('/')}/models/{settings.gemini_model}:generateContent"
    t0 = time.perf_counter()
    resp: httpx.Response | None = None
    try:
        async with httpx.AsyncClient(timeout=settings.gemini_timeout_seconds) as client:
            for attempt in range(2):
                resp = await client.post(
                    url,
                    headers={
                        "Content-Type": "application/json",
                        "x-goog-api-key": api_key,
                    },
                    json=payload,
                )
                if resp.status_code in (429, 503) and attempt == 0:
                    await asyncio.sleep(1.0)
                    continue
                break
    except httpx.TimeoutException as exc:
        raise AppError(
            "INFERENCE_TIMEOUT",
            "Vision LLM screening timed out. Please retry shortly.",
            status.HTTP_504_GATEWAY_TIMEOUT,
        ) from exc
    except httpx.HTTPError as exc:
        logger.warning("Gemini Vision HTTP transport error: %s", type(exc).__name__)
        raise AppError(
            "VISION_LLM_UNAVAILABLE",
            "Vision LLM service could not be reached.",
            status.HTTP_502_BAD_GATEWAY,
        ) from exc

    assert resp is not None
    elapsed_ms = int(round((time.perf_counter() - t0) * 1000.0))

    if resp.status_code == 429:
        raise AppError(
            "VISION_LLM_RATE_LIMITED",
            "Vision LLM rate limit reached. Please retry in a few seconds.",
            status.HTTP_429_TOO_MANY_REQUESTS,
        )
    if resp.status_code >= 400:
        logger.warning("Gemini Vision API returned HTTP %s", resp.status_code)
        raise AppError(
            "VISION_LLM_UNAVAILABLE",
            f"Vision LLM provider returned status {resp.status_code}.",
            status.HTTP_502_BAD_GATEWAY,
        )

    try:
        body = resp.json()
        candidates = body.get("candidates") or []
        parts = candidates[0]["content"]["parts"]
        raw_text = "".join(str(p.get("text", "")) for p in parts if isinstance(p, dict))
        detections, suggested_type, summary = parse_gemini_vision_payload(
            raw_text,
            orig_w=orig_w,
            orig_h=orig_h,
            expected_issue_type=expected_issue_type,
        )
    except (KeyError, IndexError, TypeError, ValueError, json.JSONDecodeError) as exc:
        logger.warning("Failed to parse Gemini Vision response: %s", type(exc).__name__)
        raise AppError(
            "VISION_LLM_INVALID_RESPONSE",
            "Vision LLM returned an unreadable response.",
            status.HTTP_502_BAD_GATEWAY,
        ) from exc

    raw_model_version = str(body.get("modelVersion") or "").strip() or settings.gemini_model
    resolved_model_version = (
        raw_model_version if raw_model_version.startswith("google/") else f"google/{raw_model_version}"
    )

    return VisionLlmResult(
        detections=detections,
        suggested_issue_type=suggested_type,
        advisory_summary=summary,
        inference_time_ms=elapsed_ms,
        model_name=settings.gemini_model,
        model_version=resolved_model_version,
    )
