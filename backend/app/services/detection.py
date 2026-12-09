"""ONNX Runtime pothole detection singleton, preprocessing, NMS, and coordinate unscaling."""

from __future__ import annotations

import asyncio
import io
import logging
import threading
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

import anyio
import cv2
import numpy as np
import onnxruntime as ort
from PIL import Image

from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.schemas.detection import BoundingBox, DetectionItem

logger = logging.getLogger(__name__)

INPUT_SIZE = 640
LETTERBOX_PAD_VALUE = 114


@dataclass(frozen=True)
class LetterboxResult:
    tensor: np.ndarray
    scale: float
    pad_left: float
    pad_top: float


@dataclass(frozen=True)
class InferenceResult:
    detections: list[DetectionItem]
    inference_time_ms: int
    heuristic_severity: Literal["low", "medium", "high"] | None
    provider: Literal["onnx", "gemini"] = "onnx"
    model_name: str | None = None
    model_version: str | None = None
    suggested_issue_type: str | None = None
    advisory_summary: str | None = None


def preprocess_yolov8(rgb_image: Image.Image, input_size: int = INPUT_SIZE) -> LetterboxResult:
    """Letterbox-resize an RGB PIL image to 640x640, normalize [0,1], and convert HWC->NCHW."""
    orig_w, orig_h = rgb_image.size
    scale = min(input_size / orig_w, input_size / orig_h)
    new_w = max(1, round(orig_w * scale))
    new_h = max(1, round(orig_h * scale))

    resized = rgb_image.resize((new_w, new_h), Image.Resampling.BILINEAR)
    pad_left = (input_size - new_w) // 2
    pad_top = (input_size - new_h) // 2

    canvas = np.full((input_size, input_size, 3), LETTERBOX_PAD_VALUE, dtype=np.uint8)
    canvas[pad_top : pad_top + new_h, pad_left : pad_left + new_w] = np.asarray(resized, dtype=np.uint8)

    chw = canvas.astype(np.float32) / 255.0
    chw = np.transpose(chw, (2, 0, 1))
    tensor = np.ascontiguousarray(np.expand_dims(chw, axis=0), dtype=np.float32)
    return LetterboxResult(tensor=tensor, scale=scale, pad_left=float(pad_left), pad_top=float(pad_top))


def validate_model_contract(raw_output: np.ndarray, target_class_id: int) -> None:
    """Verify ONNX output tensor rank and target_class_id bounds against model channels."""
    if target_class_id < 0:
        raise ValueError(f"target_class_id must be non-negative, got {target_class_id}")
    preds = np.squeeze(raw_output, axis=0)
    if preds.ndim != 2:
        raise ValueError(f"Unexpected ONNX output tensor rank: {raw_output.shape}")
    if preds.shape[0] < preds.shape[1]:
        preds = preds.T
    score_col = 4 + target_class_id
    if preds.shape[1] <= score_col:
        raise ValueError(
            f"Target class id {target_class_id} out of range for model output shape {raw_output.shape}"
        )


def postprocess_yolov8(
    raw_output: np.ndarray,
    orig_w: int,
    orig_h: int,
    scale: float,
    pad_left: float,
    pad_top: float,
    target_class_id: int,
    conf_threshold: float,
    iou_threshold: float,
) -> list[DetectionItem]:
    """Decode [1, 4+C, 8400] YOLOv8 ONNX output, run NMS, and map boxes to original pixels."""
    preds = np.squeeze(raw_output, axis=0)
    if preds.ndim != 2:
        raise ValueError(f"Unexpected ONNX output tensor rank: {raw_output.shape}")
    # Support both [4+C, 8400] (Ultralytics default) and [8400, 4+C]
    if preds.shape[0] < preds.shape[1]:
        preds = preds.T

    score_col = 4 + target_class_id
    if preds.shape[1] <= score_col:
        raise ValueError(f"Target class id {target_class_id} out of range for shape {preds.shape}")

    scores = preds[:, score_col]
    mask = scores >= conf_threshold
    if not np.any(mask):
        return []

    filtered_boxes = preds[mask, :4]
    filtered_scores = scores[mask]

    cx = filtered_boxes[:, 0]
    cy = filtered_boxes[:, 1]
    bw = filtered_boxes[:, 2]
    bh = filtered_boxes[:, 3]
    x1_lb = cx - bw / 2.0
    y1_lb = cy - bh / 2.0

    nms_boxes = np.stack([x1_lb, y1_lb, bw, bh], axis=1).tolist()
    nms_scores = filtered_scores.astype(float).tolist()

    indices = cv2.dnn.NMSBoxes(nms_boxes, nms_scores, conf_threshold, iou_threshold)
    if len(indices) == 0:
        return []

    flat_indices = np.asarray(indices).reshape(-1)
    detections: list[DetectionItem] = []
    for idx in flat_indices:
        bx, by, w, h = nms_boxes[int(idx)]
        conf = float(nms_scores[int(idx)])

        x1 = int(max(0, min(orig_w, round((bx - pad_left) / scale))))
        y1 = int(max(0, min(orig_h, round((by - pad_top) / scale))))
        x2 = int(max(0, min(orig_w, round((bx + w - pad_left) / scale))))
        y2 = int(max(0, min(orig_h, round((by + h - pad_top) / scale))))
        if x2 <= x1 or y2 <= y1:
            continue

        detections.append(
            DetectionItem(
                class_name="pothole",
                confidence=round(min(1.0, max(0.0, conf)), 4),
                bbox=BoundingBox(x1=x1, y1=y1, x2=x2, y2=y2),
            )
        )

    detections.sort(key=lambda d: d.confidence, reverse=True)
    return detections


def compute_heuristic_severity(
    detections: list[DetectionItem],
    image_width: int,
    image_height: int,
) -> Literal["low", "medium", "high"] | None:
    """Heuristic severity estimate from max/total pothole box area ratio (not an AI prediction)."""
    if not detections or image_width <= 0 or image_height <= 0:
        return None
    img_area = float(image_width * image_height)
    max_ratio = max(
        ((d.bbox.x2 - d.bbox.x1) * (d.bbox.y2 - d.bbox.y1)) / img_area
        for d in detections
    )
    if max_ratio >= 0.08 or len(detections) >= 4:
        return "high"
    if max_ratio >= 0.02 or len(detections) >= 2:
        return "medium"
    return "low"


class PotholeDetector:
    """Thread-safe ONNX Runtime singleton tuned for 512 MB / 0.1 CPU constraints."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._lock = threading.Lock()
        self._semaphore = asyncio.Semaphore(settings.inference_max_concurrency)
        self._session: ort.InferenceSession | None = None
        self._input_name: str = "images"
        self._output_name: str = "output0"

    @property
    def is_loaded(self) -> bool:
        return self._session is not None

    @property
    def is_ready(self) -> bool:
        mode = self._settings.detection_provider
        llm_ready = bool(self._settings.gemini_api_key.strip())
        if mode == "llm":
            return llm_ready
        if mode == "llm_with_onnx_fallback":
            return llm_ready or self._session is not None
        return self._session is not None

    def load(self) -> None:
        """Load the ONNX Runtime session once and execute a lightweight warm-up."""
        if self._session is not None:
            return
        with self._lock:
            if self._session is not None:
                return
            model_path: Path = self._settings.resolved_model_path
            if not model_path.exists():
                raise FileNotFoundError(f"ONNX model artifact not found at {model_path}")

            opts = ort.SessionOptions()
            opts.intra_op_num_threads = self._settings.ort_intra_op_threads
            opts.inter_op_num_threads = 1
            # Disable memory pattern arena growth to minimize peak RSS on 512 MB hosts.
            opts.enable_mem_pattern = False

            session = ort.InferenceSession(
                str(model_path),
                sess_options=opts,
                providers=["CPUExecutionProvider"],
            )
            self._input_name = session.get_inputs()[0].name
            self._output_name = session.get_outputs()[0].name

            warmup = np.zeros((1, 3, INPUT_SIZE, INPUT_SIZE), dtype=np.float32)
            warmup_out = session.run([self._output_name], {self._input_name: warmup})[0]
            validate_model_contract(warmup_out, self._settings.target_class_id)
            self._session = session
            logger.info("Loaded ONNX model %s from %s", self._settings.model_name, model_path)

    def _run_sync(self, rgb_image: Image.Image) -> InferenceResult:
        if self._session is None:
            self.load()
        assert self._session is not None

        orig_w, orig_h = rgb_image.size
        lb = preprocess_yolov8(rgb_image, INPUT_SIZE)

        t0 = time.perf_counter()
        raw = self._session.run([self._output_name], {self._input_name: lb.tensor})[0]
        elapsed_ms = int(round((time.perf_counter() - t0) * 1000.0))

        detections = postprocess_yolov8(
            raw_output=raw,
            orig_w=orig_w,
            orig_h=orig_h,
            scale=lb.scale,
            pad_left=lb.pad_left,
            pad_top=lb.pad_top,
            target_class_id=self._settings.target_class_id,
            conf_threshold=self._settings.confidence_threshold,
            iou_threshold=self._settings.nms_iou_threshold,
        )
        severity = compute_heuristic_severity(detections, orig_w, orig_h)
        return InferenceResult(
            detections=detections,
            inference_time_ms=elapsed_ms,
            heuristic_severity=severity,
            provider="onnx",
            model_name=self._settings.model_name,
            model_version=self._settings.model_version,
            suggested_issue_type="pothole" if detections else None,
        )

    async def detect(self, rgb_image: Image.Image) -> InferenceResult:
        """Execute bounded, timeout-enforced CPU inference."""
        try:
            async with self._semaphore:
                return await asyncio.wait_for(
                    anyio.to_thread.run_sync(self._run_sync, rgb_image),
                    timeout=self._settings.inference_timeout_seconds,
                )
        except TimeoutError as exc:
            raise AppError(
                "INFERENCE_TIMEOUT",
                "AI detection timed out on CPU. Please retry with a smaller photo.",
                504,
            ) from exc

    async def detect_hazard(
        self,
        rgb_image: Image.Image,
        *,
        issue_type: str = "pothole",
        clean_bytes: bytes | None = None,
        mime_type: str = "image/jpeg",
    ) -> InferenceResult:
        """Screen any civic hazard via direct Vision LLM with optional ONNX pothole fallback."""
        from app.services.vision_llm import screen_image_with_gemini

        mode = self._settings.detection_provider
        if mode == "onnx":
            if issue_type != "pothole":
                raise AppError(
                    "LLM_NOT_CONFIGURED",
                    "ONNX-only mode supports pothole detection only.",
                    503,
                )
            return await self.detect(rgb_image)

        has_llm_key = bool(self._settings.gemini_api_key.strip())
        if has_llm_key:
            payload_bytes = clean_bytes
            payload_mime = mime_type
            if not payload_bytes:
                buf = io.BytesIO()
                rgb_image.save(buf, format="JPEG", quality=90)
                payload_bytes = buf.getvalue()
                payload_mime = "image/jpeg"

            orig_w, orig_h = rgb_image.size
            try:
                llm_res = await screen_image_with_gemini(
                    image_bytes=payload_bytes,
                    mime_type=payload_mime,
                    orig_w=orig_w,
                    orig_h=orig_h,
                    expected_issue_type=issue_type,
                    settings=self._settings,
                )
                sev = compute_heuristic_severity(llm_res.detections, orig_w, orig_h)
                return InferenceResult(
                    detections=llm_res.detections,
                    inference_time_ms=llm_res.inference_time_ms,
                    heuristic_severity=sev,
                    provider="gemini",
                    model_name=llm_res.model_name,
                    model_version=llm_res.model_version,
                    suggested_issue_type=llm_res.suggested_issue_type,
                    advisory_summary=llm_res.advisory_summary,
                )
            except AppError as exc:
                if mode == "llm_with_onnx_fallback" and issue_type == "pothole":
                    logger.warning(
                        "Vision LLM screening failed (%s); falling back to local ONNX pothole model",
                        exc.code,
                    )
                    return await self.detect(rgb_image)
                raise

        if mode == "llm_with_onnx_fallback" and issue_type == "pothole":
            return await self.detect(rgb_image)

        raise AppError(
            "LLM_NOT_CONFIGURED",
            "GEMINI_API_KEY is not configured for Vision LLM screening.",
            503,
        )


_detector: PotholeDetector | None = None


def get_detector() -> PotholeDetector:
    global _detector
    if _detector is None:
        _detector = PotholeDetector(get_settings())
    return _detector
