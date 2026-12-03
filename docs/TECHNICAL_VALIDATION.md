# CivicEye AI — Phase 1.1 Technical Validation Report

**Date**: 2026-12-04  
**Status**: Validation Complete (Pre-Implementation Gate)

---

## 1. Environment & Serena MCP Validation

- **Workspace**: `C:\Users\tasin\Desktop\civicProject` (documentation & `.context-engine/` only; no application code written).
- **Local Versions**: Python `3.14.4` (`pip 26.0.1`, `onnxruntime 1.30.0`), Node.js `v24.22.3`, npm `11.19.1`, Git `2.52.0.windows.1`.
- **Serena MCP**: `uv` and `uvx` are not installed; `C:\Users\tasin\.gemini\config\mcp_config.json` exists and is `0` bytes (empty). Serena MCP is **not active** yet. Exact manual installation and JSON setup steps are documented in [DEVELOPMENT_SETUP.md](DEVELOPMENT_SETUP.md).

---

## 2. AI Model Investigation & Direct ONNX Graph Inspection

### 2.1 Primary Prompt Candidate Blocked
- `AMD-PAVS-AI/pothole-detection` (`pothole_yolox_s.onnx`) returned **`HTTP 401 Unauthorized`** on Hugging Face API, `README.md`, `onnx_utils.py`, and web endpoints without credentials.

### 2.2 Public Object-Detection Candidates Evaluated
Three publicly accessible Hugging Face **object-detection** (bounding-box, not segmentation) ONNX models were downloaded into an isolated temporary validation directory (`scratch/model_validation/`, excluded from Git) and inspected directly via `onnxruntime==1.30.0`:

| Criterion | `vinothvikas1987/pothole-detection-yolov8` | `peterhdd/pothole-detection-yolov8` | `KovD3v/potHoles` |
| :--- | :--- | :--- | :--- |
| **Access / Format** | Public HF, `best.onnx` | Public HF, `best.onnx` | Public HF, `onnx/model.onnx` & `model_quantized.onnx` |
| **Architecture** | YOLOv8s (`object-detection`, 5 RDD classes; class `3 = Pothole`) | YOLOv8s (`object-detection`, 1 class: `pothole`) | `YolosForObjectDetection` (ViT-tiny DETR-style) |
| **HF Card License / ONNX Embedded License** | HF: `apache-2.0` / ONNX metadata: `AGPL-3.0 (Ultralytics 8.4.12)` | HF: `apache-2.0` / ONNX metadata: `AGPL-3.0 (Ultralytics 8.4.7)` | `MIT` (Optimum ONNX export) |
| **ONNX File Size** | `42.68 MB` (`44,752,195` bytes) | `42.67 MB` (`44,746,345` bytes) | `9.13 MB` quantized / `24.95 MB` FP32 |
| **Verified Input Tensor** | `images`: `[1, 3, 640, 640]` `float32` | `images`: `[1, 3, 640, 640]` `float32` | `pixel_values`: `[B, 3, H, W]` `float32` |
| **Verified Output Tensor(s)** | `output0`: `[1, 9, 8400]` `float32` (`nms=False`) | `output0`: `[1, 5, 8400]` `float32` (`nms=False`) | `logits`: `[B, 100, 3]`, `pred_boxes`: `[B, 100, 4]` |
| **Preprocessing** | RGB, `[0, 1]` float32, NCHW, 640×640 letterbox | RGB, `[0, 1]` float32, NCHW, 640×640 letterbox | RGB, ImageNet mean/std, `512–864`px (mult of 16) |
| **Postprocessing** | Transpose `(8400, 9)`, filter class `3` (`Pothole`), conf thresh + `cv2.dnn.NMSBoxes`, unscale | Transpose `(8400, 5)`, filter class `0`, conf thresh + `cv2.dnn.NMSBoxes`, unscale | Softmax logits (class mapping undocumented), unnormalize `[cx,cy,w,h]` |
| **Upstream Reported Metrics** | Pothole `mAP50=0.782`, `P=0.706`, `R=0.740` (26,869 RDD images) | Plots only (`results.png`), no numeric table | None (`[More Information Needed]`) |
| **Dummy CPU Pass (This Machine)** | `392.2 – 473.0 ms` | `418.0 – 517.2 ms` | `787.2 ms` (`[1, 3, 512, 640]` quantized) |

### 2.3 Recommendation
- **Primary Selected Model**: **`vinothvikas1987/pothole-detection-yolov8` (`best.onnx`, filtered to class `3: Pothole`)**.
  - *Why*: Publicly downloadable, trained on 26,869 RDD images, documented per-class pothole metrics (`mAP50=0.782`), `392–473 ms` local CPU dummy pass, and verified **`~162 MB` peak RSS** (`~49 MB` baseline -> `~101.5 MB` loaded -> `~162 MB` post-inference with `intra_op_num_threads=1`, `enable_mem_pattern=False`).
  - *Licensing Audit*: HF model card declares `apache-2.0` (no `LICENSE` file in repo), whereas embedded ONNX metadata written by Ultralytics `8.4.12` states `AGPL-3.0`, and RDD2022 training data is `CC BY 4.0`. Per Ultralytics' terms, the `.onnx` derivative remains subject to **AGPL-3.0**; suitable for CivicEye AI when published open-source under **AGPL-3.0** with full attribution (never stripping ONNX metadata). For permissive MIT-only repos, `KovD3v/potHoles` (`MIT`) is the fallback.
- **Fallback Model**: **`peterhdd/pothole-detection-yolov8` (`best.onnx`)** (identical YOLOv8s pipeline, single-class `[1, 5, 8400]`, also embeds Ultralytics `AGPL-3.0`), or **`KovD3v/potHoles`** (`MIT`).

---

## 3. Python 3.14.4 Compatibility Validation

Queried PyPI JSON metadata on 2026-12-04 for every planned backend dependency:
- **Native / Compiled Wheels Verified (`cp314 win_amd64` or `abi3`)**: `pydantic-core 2.50.5` (`cp314`), `sqlalchemy 2.1.9` (`cp314`), `psycopg-binary 3.3.9` (`cp314`), `asyncpg 0.32.0` (`cp314`), `cryptography 51.0.0` (`cp314` + `abi3`), `onnxruntime 1.32.0` (`cp314`; `1.30.0` installed locally), `numpy 2.5.5` (`cp314`), `pillow 13.0.0` (`cp314`), `opencv-python-headless 5.1.0.95` (`abi3`).
- **Pure Python (`py3-none-any`)**: `fastapi 0.165.1`, `pydantic 2.14.4`, `pydantic-settings 2.16.4`, `supabase 2.34.1`, `pyjwt 2.15.1`, `python-multipart 0.0.34`, `slowapi 0.1.10`, `uvicorn 0.55.0`, `httpx 0.29.0`.
- **Verdict**: **Python `3.14.4` is compatible** using a project-local `backend/.venv`. For production Docker parity, `backend/Dockerfile` will pin `python:3.12-slim` (standard LTS container image).

---

## 4. Hosting Feasibility Comparison (Verified Official Policies)

| Platform / Tier | Account / Card | CPU & RAM | Sleep / Limits | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| **Hugging Face Spaces (Docker, `cpu-basic`)** | **Requires PRO (`$9/mo`)** or paid billing (Free = Static only) | 2 vCPU, 16 GB RAM *(PRO only)* | 48h sleep | **Disqualified for `$0` Free Tier** |
| **Railway (30d `$5` Trial -> Free)** | **No card** for 30d `$5` Trial | **1 vCPU, 512 MB RAM** | Always-on (optional sleep) | **Best `$0` No-Card Host** (with 512 MB hardening) |
| **Render (Free Web Service)** | **No card** | **0.1 CPU, 512 MB RAM** | 15 min idle sleep; 750h/mo | **Backup `$0` No-Card Host** (slow 0.1 CPU) |
| **Google Cloud Run (Always Free)** | **Card strictly required** (`$1` budget alert) | **1–2 GB RAM, 1–2 vCPU** | Scales to zero (`180k vCPU-s`, `360k GiB-s`/mo free) | **Best `$0` Option If Card Allowed** |

**Recommendation**: Use **Railway Free Trial** (`$5` 30-day credit, no card, `1 vCPU / 512 MB RAM`, `--workers 1`, `INFERENCE_MAX_CONCURRENCY=1`, `enable_mem_pattern=False`) as the primary zero-cost no-card backend host (with **Render Free** as backup), or **Google Cloud Run** (`1–2 GB RAM`, scales to zero) if attaching a billing card for Always-Free verification is acceptable.

---

## 5. Architecture & Cross-Document Consistency Fixes

Audited `SYSTEM_ARCHITECTURE.md`, `AI_MODEL_STRATEGY.md`, `DATABASE_DESIGN.md`, `API_SPECIFICATION.md`, `DEPLOYMENT_GUIDE.md`, and `IMPLEMENTATION_ROADMAP.md`, resolving the following:
1. **Model Reference & License Alignment**: Replaced unverified `yolox-s-pothole` references with `vinothvikas1987/pothole-detection-yolov8` (`best.onnx`, class `3: Pothole`, `[1, 3, 640, 640]` -> `[1, 9, 8400]`), documented `TARGET_CLASS_ID`, and disclosed the HF `apache-2.0` vs. embedded ONNX `AGPL-3.0` discrepancy.
2. **Detection-to-Report Integrity**: Added `detection_log_id` (returned by `POST /api/v1/detection/potholes` and accepted by `POST /api/v1/reports`) plus `detections jsonb` on `detection_logs` so `POST /api/v1/reports` hydrates server-recorded AI predictions instead of trusting client JSON bounding boxes.
3. **Zero-Cost Hosting Correction**: Disqualified Hugging Face Spaces Docker for free accounts (`$9/mo` PRO required); standardized 512 MB container hardening (`--workers 1`, `INFERENCE_MAX_CONCURRENCY=1`) for Railway Free Trial / Render Free, with Google Cloud Run Always Free as the card-verified upgrade path.
4. **Port Alignment**: Standardized `backend/Dockerfile` to `${PORT:-8000}` (honoring Railway/Render/Cloud Run injected `$PORT`).
5. **FastAPI + RLS Boundary**: Explicitly documented that FastAPI's `DATABASE_URL` connection enforces owner/admin checks in SQLAlchemy service methods while Supabase RLS guards direct `anon`/`authenticated` browser access.

---

## 6. Remaining Blockers / Risks

1. **Real-Image Validation**: Dummy `[1, 3, 640, 640]` tensor passes succeeded (`392–473 ms`, `~162 MB` ORT RSS). Testing on 5 real pothole + 5 non-pothole photos happens during Day 1 Hour 10–16 to tune `CONFIDENCE_THRESHOLD` (`0.40`).
2. **512 MB Free-Tier RAM Ceiling**: Concurrency is capped at `INFERENCE_MAX_CONCURRENCY=1` on Railway/Render free tiers; cold wakes (15-min idle sleep on Render, or optional sleep on Railway) require a friendly frontend wake-up/loading state.
3. **Serena MCP Manual Step**: Requires user installation of `uv`/`uvx` and saving `mcp_config.json` if Serena navigation is desired.
