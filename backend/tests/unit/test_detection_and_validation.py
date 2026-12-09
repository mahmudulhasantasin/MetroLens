"""Unit tests for image validation, YOLOv8 preprocessing/postprocessing, NMS, and heuristic severity."""

from __future__ import annotations

import asyncio
import io

import numpy as np
import pytest
from fastapi import UploadFile
from PIL import Image, ImageOps

from app.core.config import Settings
from app.core.errors import AppError
from app.schemas.detection import BoundingBox, DetectionItem
from app.services.detection import (
    PotholeDetector,
    compute_heuristic_severity,
    postprocess_yolov8,
    preprocess_yolov8,
    validate_model_contract,
)
from app.services.image_validator import read_and_validate_image
from app.services.vision_llm import parse_gemini_vision_payload


def _make_image_bytes(fmt: str = "JPEG", size: tuple[int, int] = (320, 240)) -> bytes:
    img = Image.new("RGB", size, color=(120, 130, 140))
    buf = io.BytesIO()
    img.save(buf, format=fmt)
    return buf.getvalue()


def test_valid_jpeg_strips_exif_and_preserves_dims() -> None:
    raw = _make_image_bytes("JPEG", (400, 300))
    upload = UploadFile(filename="road.jpg", file=io.BytesIO(raw))
    res = asyncio.run(read_and_validate_image(upload, max_bytes=5 * 1024 * 1024))
    assert res.mime_type == "image/jpeg"
    assert res.width == 400
    assert res.height == 300
    assert len(res.clean_bytes) > 0


def test_rejects_fake_extension_magic_bytes() -> None:
    upload = UploadFile(filename="fake.jpg", file=io.BytesIO(b"not an image payload"))
    with pytest.raises(AppError) as exc:
        asyncio.run(read_and_validate_image(upload, max_bytes=5 * 1024 * 1024))
    assert exc.value.code == "INVALID_IMAGE_TYPE"


def test_rejects_oversized_upload() -> None:
    upload = UploadFile(filename="big.jpg", file=io.BytesIO(b"\xff\xd8\xff" + b"0" * 2048))
    with pytest.raises(AppError) as exc:
        asyncio.run(read_and_validate_image(upload, max_bytes=1024))
    assert exc.value.status_code == 413


def test_rejects_oversized_dimensions_before_pixel_conversion(monkeypatch: pytest.MonkeyPatch) -> None:
    raw = _make_image_bytes("JPEG", (5000, 2000))
    upload = UploadFile(filename="wide.jpg", file=io.BytesIO(raw))

    def _fail_if_called(_img):
        raise AssertionError("exif_transpose should not run on oversized dimensions")

    monkeypatch.setattr(ImageOps, "exif_transpose", _fail_if_called)
    with pytest.raises(AppError) as exc:
        asyncio.run(read_and_validate_image(upload, max_bytes=5 * 1024 * 1024))
    assert exc.value.code == "IMAGE_TOO_LARGE"


def test_rejects_decompression_bomb_error(monkeypatch: pytest.MonkeyPatch) -> None:
    raw = _make_image_bytes("JPEG", (320, 240))
    upload = UploadFile(filename="bomb.jpg", file=io.BytesIO(raw))

    def _raise_bomb(*_args, **_kwargs):
        raise Image.DecompressionBombError("Image size exceeds limit")

    monkeypatch.setattr(Image, "open", _raise_bomb)
    with pytest.raises(AppError) as exc:
        asyncio.run(read_and_validate_image(upload, max_bytes=5 * 1024 * 1024))
    assert exc.value.code == "CORRUPT_IMAGE"


def test_preprocess_letterbox_shape_and_range() -> None:
    img = Image.new("RGB", (1280, 720), color=(255, 0, 0))
    lb = preprocess_yolov8(img, 640)
    assert lb.tensor.shape == (1, 3, 640, 640)
    assert lb.tensor.dtype == np.float32
    assert 0.0 <= float(lb.tensor.min()) <= float(lb.tensor.max()) <= 1.0
    assert lb.scale == pytest.approx(0.5)
    assert lb.pad_left == 0.0
    assert lb.pad_top == 140.0


def test_postprocess_filters_class_applies_nms_and_unscales() -> None:
    raw = np.zeros((1, 9, 8400), dtype=np.float32)
    raw[0, 0:4, 0] = [320.0, 320.0, 100.0, 100.0]
    raw[0, 4 + 3, 0] = 0.90
    raw[0, 0:4, 1] = [322.0, 322.0, 98.0, 98.0]
    raw[0, 4 + 3, 1] = 0.65
    raw[0, 0:4, 2] = [100.0, 100.0, 50.0, 50.0]
    raw[0, 4 + 0, 2] = 0.99

    dets = postprocess_yolov8(
        raw_output=raw,
        orig_w=1280,
        orig_h=720,
        scale=0.5,
        pad_left=0.0,
        pad_top=140.0,
        target_class_id=3,
        conf_threshold=0.40,
        iou_threshold=0.45,
    )
    assert len(dets) == 1
    assert dets[0].class_name == "pothole"
    assert dets[0].confidence == pytest.approx(0.90, abs=1e-3)
    assert (dets[0].bbox.x1, dets[0].bbox.y1, dets[0].bbox.x2, dets[0].bbox.y2) == (540, 260, 740, 460)


def test_heuristic_severity_thresholds() -> None:
    small = [DetectionItem(class_name="pothole", confidence=0.8, bbox=BoundingBox(x1=0, y1=0, x2=50, y2=50))]
    assert compute_heuristic_severity(small, 1000, 1000) == "low"
    med = [DetectionItem(class_name="pothole", confidence=0.8, bbox=BoundingBox(x1=0, y1=0, x2=200, y2=200))]
    assert compute_heuristic_severity(med, 1000, 1000) == "medium"
    high = [DetectionItem(class_name="pothole", confidence=0.8, bbox=BoundingBox(x1=0, y1=0, x2=400, y2=300))]
    assert compute_heuristic_severity(high, 1000, 1000) == "high"
    assert compute_heuristic_severity([], 1000, 1000) is None


def test_validate_model_contract_rejects_out_of_range_class_id() -> None:
    single_class_out = np.zeros((1, 5, 8400), dtype=np.float32)
    validate_model_contract(single_class_out, target_class_id=0)
    with pytest.raises(ValueError, match="out of range"):
        validate_model_contract(single_class_out, target_class_id=3)
    with pytest.raises(ValueError, match="non-negative"):
        validate_model_contract(single_class_out, target_class_id=-1)


def test_parse_gemini_vision_payload_converts_normalized_boxes() -> None:
    payload = """{
      "hazard_present": true,
      "detected_issue_type": "waterlogging",
      "summary": "Standing rainwater covering the right lane.",
      "detections": [
        {"label": "waterlogging", "confidence": 0.91, "box_2d": [500, 100, 900, 800]}
      ]
    }"""
    dets, suggested, summary = parse_gemini_vision_payload(
        payload,
        orig_w=1000,
        orig_h=500,
        expected_issue_type="waterlogging",
    )
    assert suggested == "waterlogging"
    assert summary == "Standing rainwater covering the right lane."
    assert len(dets) == 1
    assert dets[0].class_name == "waterlogging"
    assert (dets[0].bbox.x1, dets[0].bbox.y1, dets[0].bbox.x2, dets[0].bbox.y2) == (100, 250, 800, 450)


def test_detector_falls_back_to_onnx_when_llm_fails_on_pothole(monkeypatch: pytest.MonkeyPatch) -> None:
    settings = Settings(
        detection_provider="llm_with_onnx_fallback",
        gemini_api_key="fake-test-key",
    )
    detector = PotholeDetector(settings)

    async def _fail_llm(**_kwargs):
        raise AppError("VISION_LLM_RATE_LIMITED", "Rate limited", 429)

    monkeypatch.setattr("app.services.vision_llm.screen_image_with_gemini", _fail_llm)
    monkeypatch.setattr(
        detector,
        "_run_sync",
        lambda _img: type(
            "R",
            (),
            {
                "detections": [
                    DetectionItem(class_name="pothole", confidence=0.77, bbox=BoundingBox(x1=10, y1=10, x2=100, y2=100))
                ],
                "inference_time_ms": 15,
                "heuristic_severity": "medium",
                "provider": "onnx",
                "model_name": "yolov8s-pothole",
                "model_version": "peterhdd/pothole-detection-yolov8@best.onnx",
                "suggested_issue_type": "pothole",
                "advisory_summary": None,
            },
        )(),
    )
    res = asyncio.run(detector.detect_hazard(Image.new("RGB", (320, 240)), issue_type="pothole"))
    assert res.provider == "onnx"
    assert len(res.detections) == 1
