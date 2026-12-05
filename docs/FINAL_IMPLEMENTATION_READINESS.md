# MetroLens — Final Implementation Readiness

**Date**: 2026-12-04  
**Status**: Pre-Implementation Audits Complete — Awaiting Final Approval

---

## 1. Final Model Decision & License Status

- **Selected Model (Shipped Default)**: **`peterhdd/pothole-detection-yolov8`** (`best.onnx`, `44,746,345` bytes / `42.67 MB`, YOLOv8s `640×640`, single-class `0: pothole`).
  - Verified tensors: `images [1, 3, 640, 640]` (`float32`) -> `output0 [1, 5, 8400]` (`float32`).
  - Switched from initial candidate `vinothvikas1987/pothole-detection-yolov8` (class `3: Pothole`, `[1, 9, 8400]`) after real-image smoke testing (see `docs/TESTING_RESULTS.md`).
  - Startup model contract validation verifies `target_class_id` against ONNX output channels before marking `/ready` ready.
- **License Status**:
  - **Discrepancy Documented**: HF card says `apache-2.0`; embedded ONNX metadata (`Ultralytics 8.4.12`) states **`AGPL-3.0`**; RDD2022 dataset is **`CC BY 4.0`**.
  - **Resolution**: Keep embedded ONNX metadata untouched, publish MetroLens as open-source under **AGPL-3.0** with full Ultralytics + RDD2022 attribution (zero Enterprise fee needed for open-source AGPL-3.0 compliance). *(If you strictly require MIT/Apache-2.0-only licensing, confirm switching to `KovD3v/potHoles`.)*

---

## 2. Final Hosting Decision

- **Frontend**: **Vercel Hobby** (`$0`, Next.js App Router, TypeScript, Tailwind).
- **Database / Auth / Storage**: **Supabase Free Tier** (`$0`, PostgreSQL + RLS, Auth, private `report-images` Storage).
- **Backend**: **Render Web Service (Free Tier: `$0`, 512 MB RAM, 0.1 CPU)**.
  - Bound to `0.0.0.0:$PORT` with `--workers 1`, `INFERENCE_MAX_CONCURRENCY=1`, `intra_op_num_threads=1`, `enable_mem_pattern=False`.
  - In-memory `BytesIO` image preprocessing only (zero local upload storage); persistent images stored in Supabase Storage.
  - Exposes `/health`, `/ready`, and `/health/ready`.
  - Handles 15-minute idle spin-down and cold starts in the frontend UI; live deployed inference latency & memory must be measured before declaring deployment successful.

---

## 3. Remaining Blockers / User Decisions

1. **Hosting Account Choice**: Confirm **Railway Free Trial (`$5` no-card, 512 MB)** vs. **Google Cloud Run (card-verified Always Free, 1–2 GB)**.
2. **License Choice**: Confirm publishing the repo under **AGPL-3.0** to comply with `vinothvikas1987/pothole-detection-yolov8` (`best.onnx`) metadata (or request switching to MIT `KovD3v/potHoles`).
3. **Supabase Project Credentials**: Needed during Hour 2–6 to run `001_schema_and_rls.sql` and wire Auth/Storage.
4. **Real-Image Smoke Validation (Hour 10–16)**: Test `best.onnx` on 5 real pothole + 5 non-pothole photos and measure real CPU latency/false positives.

---

## 4. Final Implementation Sequence (Post-Approval)

1. **Scaffold & Environment (Hour 2–6)**: Create `backend/.venv` (Python `3.14.4`), FastAPI app, `backend/Dockerfile` (`python:3.12-slim`, `--workers 1`), and Next.js + Tailwind + shadcn/ui `frontend/`.
2. **Database, Auth & RLS (Hour 6–10)**: Apply `backend/sql/001_schema_and_rls.sql`, implement JWKS/JWT `POST /api/v1/auth/verify`, and wire Supabase Auth login/register.
3. **ONNX Detection Pipeline (Hour 10–16)**: Implement `image_validator.py`, `detection.py` (512 MB-hardened singleton), `POST /api/v1/detection/potholes`, and run the 10-image smoke test.
4. **Reports & Private Storage (Hour 16–20)**: Implement `storage.py` (EXIF strip + private bucket + 300s signed URLs), `POST /api/v1/reports` (hydrating `detection_log_id`), `GET /api/v1/reports/me`, `GET/PATCH /api/v1/reports/{id}`, and Citizen UI.
5. **Public Map & Admin Dashboard (Hour 20–29)**: Implement `GET /api/v1/reports/public`, Leaflet/OSM map, `/api/v1/admin/*` endpoints, and real SQL analytics.
6. **Testing, Deploy & Submission (Hour 29–48)**: Run `pytest` + frontend checks, deploy backend + Vercel, record measured results, `README.md`, and demo video.
