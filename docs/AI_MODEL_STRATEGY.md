# CivicEye AI — AI Model Strategy & Verified Licensing

## 1. Original Candidate Blocker & Verified Selection

### 1.1 Original Candidate (`AMD-PAVS-AI/pothole-detection`)
- **Status**: **Blocked (`HTTP 401 Unauthorized`)** on Hugging Face API, `README.md`, and `onnx_utils.py` without credentials.

### 1.2 Active Default Model (`peterhdd/pothole-detection-yolov8`)
- **Repository**: `https://huggingface.co/peterhdd/pothole-detection-yolov8` (Public)
- **Repository Files Inspected**: `best.onnx`, `best.pt`, `config.json`, `confusion_matrix.png`, `results.png`, `val_batch1_pred.jpg`, `README.md`.
- **Artifact**: `best.onnx` (`42.67 MB` / `44,746,345` bytes)
- **Architecture**: YOLOv8s (`object-detection`, single-class `0: pothole`, trained on `Ryukijano/Pothole-detection-Yolov8`, 100 epochs, `640×640`).
- **Why Selected Over `vinothvikas1987/pothole-detection-yolov8`**: During 10-image real-photo smoke testing ([TESTING_RESULTS.md](TESTING_RESULTS.md)), `vinothvikas1987` (trained on wide dashcam/drone RDD2022 frames) scored `0/5` detections on citizen close-up pothole photos (`max_conf <= 0.0027`), whereas `peterhdd` detected `4/5` potholes (`0.4492–0.7702`) with `0/5` false positives on outdoor non-pothole scenes. Both share the exact same YOLOv8s ONNX code path (`TARGET_CLASS_ID=0` vs `3`).

### 1.3 Model Licensing Audit & Discrepancy Disclosure

| Source | Declared License / Terms | Notes |
| :--- | :--- | :--- |
| **HF Model Card (`README.md`)** | `apache-2.0` | Declared in YAML frontmatter on both `peterhdd` and `vinothvikas1987`; no `LICENSE` file in either repo. |
| **Embedded ONNX Metadata (`best.onnx`)** | **`AGPL-3.0 License`** (`https://ultralytics.com/license`) | Embedded by Ultralytics (`8.4.7` / `8.4.12`, `author: Ultralytics`); **preserved untouched**. |
| **Upstream Framework (`Ultralytics/YOLOv8`)** | **AGPL-3.0** (or paid Ultralytics Enterprise) | Per Ultralytics licensing, fine-tuned weights and ONNX exports remain subject to AGPL-3.0 unless a paid Enterprise license is held. |
| **RDD2022 Dataset (Alternative Model)** | **CC BY 4.0** (or CC BY-SA 4.0) | Applies when using `vinothvikas1987` (`Arya et al., arXiv:2209.08538`). |

- **Audit Conclusion**: A Hugging Face model card tag (`apache-2.0`) does **not** override Ultralytics' upstream `AGPL-3.0` terms on derivative `.onnx` weights. We **do not** modify or strip the embedded ONNX metadata, and we release CivicEye AI open-source under **AGPL-3.0** without claiming our license covers third-party assets.

### 1.4 Alternative & Fallback Models
1. **Wide-Angle Dashcam/Drone Alternative**: `vinothvikas1987/pothole-detection-yolov8` (`best.onnx`, `42.68 MB`, 5 RDD classes -> `TARGET_CLASS_ID=3`).
2. **MIT-Licensed Secondary Fallback**: `KovD3v/potHoles` (`onnx/model_quantized.onnx`, `9.13 MB`, `MIT`, exhibited high false-positive rates on non-pothole images in smoke testing).

---

## 2. Verified ONNX Tensor Contract (`peterhdd/pothole-detection-yolov8`)

Inspected directly via `onnxruntime` (`CPUExecutionProvider`) on 2026-12-04:
- **Input Tensor**: `images`, shape `[1, 3, 640, 640]`, `float32`
- **Output Tensor**: `output0`, shape `[1, 5, 8400]`, `float32` (`nms=False`, `[cx, cy, w, h, pothole_conf]` across `8400` anchors)
- **Measured Real-Image CPU Latency (`intra_op_num_threads=1`, `enable_mem_pattern=False`)**: `1,209 – 1,524 ms` across 10 test images (`4/5` potholes detected, `0/5` outdoor non-pothole false positives).

---

## 3. Exact Preprocessing, Postprocessing & Coordinate Conversion

1. **Preprocessing**: Decode via Pillow, `ImageOps.exif_transpose`, convert to `RGB`, letterbox resize to `640×640` with constant pad `114`, scale `img / 255.0` (`float32`), transpose `HWC -> CHW`, batch `(1, 3, 640, 640)`.
2. **Inference**: `session.run(["output0"], {"images": input_tensor})[0]`.
3. **Postprocessing & NMS**: Transpose `(5, 8400) -> (8400, 5)`, select class `0` (`pothole`, configurable via `TARGET_CLASS_ID`), filter `score >= CONFIDENCE_THRESHOLD` (`0.40`), run `cv2.dnn.NMSBoxes(..., 0.40, 0.45)`.
4. **Coordinate Unscaling**: Subtract letterbox pad `(pad_left, pad_top)`, divide by `scale`, clamp to `[0, orig_w]` and `[0, orig_h]`.

---

## 4. Inference Architecture & Memory Hardening

- **Model Singleton**: Loaded once during FastAPI `lifespan` startup with `SessionOptions.intra_op_num_threads = 1`, `enable_mem_pattern = False` (reduces peak arena footprint on 512 MB hosts).
- **Concurrency & Timeouts**: `uvicorn --workers 1`, `asyncio.Semaphore(INFERENCE_MAX_CONCURRENCY=1)`, `INFERENCE_TIMEOUT_SECONDS=15`, `MAX_UPLOAD_SIZE_MB=5`, max image dimensions `4096×4096` (downscaled before heavy buffers).

---

## 5. Heuristic Severity Estimation & Limitations

- **Heuristic Severity (`heuristic_bbox`)**: Initial severity is computed deterministically from detected pothole bounding-box area ratio (`< 2%` = `low`, `2%–8%` = `medium`, `> 8%` = `high`), labeled explicitly as a heuristic rather than an AI severity prediction.
- **Single-Class MVP Scope**: `garbage`, `waterlogging`, and `other` issues are manual (`ai_detected = false`).
- **Functional Smoke Test**: 5 real pothole + 5 non-pothole images tested during Hour 10–16 (functional sanity check, not a statistical accuracy benchmark).
