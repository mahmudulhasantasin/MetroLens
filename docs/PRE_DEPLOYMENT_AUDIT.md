# CivicEye AI — Pre-Deployment Production Audit

**Date**: 2026-12-04  
**Scope**: Codebase, model provenance/licensing, Render Free readiness, Supabase/API security, and Next.js integration audit (zero new features added; zero external services modified).

---

## 1. Executive Summary & Deployment Readiness Verdict

**Verdict**: **READY FOR INITIAL EXTERNAL DEPLOYMENT & LIVE RENDER VERIFICATION** *(pending live Supabase SQL execution, live Render Free Docker build + `0.1 CPU / 512 MB` benchmark, and Vercel deploy).*

All 4 pre-deployment audit fixes identified in the initial audit have now been implemented and verified locally (`19/19` pytest checks pass; `tsc`, `eslint`, and `next build` pass). Remaining external checks (Docker build, live Supabase RLS queries, and Render `0.1 CPU` cold-start/memory measurement) cannot be executed until pushed to the target platforms.

---

## 2. Active Model Audit (`peterhdd/pothole-detection-yolov8`)

### 2.1 Verified Provenance & Class ID 0 Evidence
- **Model Repository**: `https://huggingface.co/peterhdd/pothole-detection-yolov8` (`best.onnx`, `44,746,345` bytes / `42.67 MB`).
- **Training Source Repo**: `https://github.com/PeterHdd/pothole-detection-yolo` (`README.md` specifies `Model: YOLOv8s`, `Task: Object Detection`, `Classes: 1 (pothole)`, `Image Size: 640×640`, `Epochs: 100`, `Framework: Ultralytics YOLO`).
- **Dataset Source**: `https://huggingface.co/datasets/Ryukijano/Pothole-detection-Yolov8` (`data.yaml` specifies `nc: 1`, `names: ['0']`, exported from Roboflow Universe `project-ssayl/potholes-detection-d4rma/dataset/1`).
- **Inspected ONNX Graph (`backend/models/pothole_yolov8s.onnx`)**:
  - `Producer`: `pytorch`
  - `Custom metadata`: `author: Ultralytics`, `version: 8.4.7`, `task: detect`, `imgsz: [640, 640]`, `stride: 32`, `names: {0: '0'}`, `args: {'batch': 1, 'half': False, 'dynamic': False, 'simplify': True, 'nms': False}`, `license: AGPL-3.0 License (https://ultralytics.com/license)`.
  - `Input`: `images`, shape `[1, 3, 640, 640]`, `tensor(float)`.
  - `Output`: `output0`, shape `[1, 5, 8400]`, `tensor(float)`.
- **Class ID Conclusion**: Primary source evidence (`data.yaml` `nc: 1, names: ['0']`, GitHub README `Classes: 1 (pothole)`, and ONNX `names: {0: '0'}`) confirms **class ID `0` is `pothole`**.

### 2.2 Model & Dataset License Findings
- **Discrepancy Preserved**:
  - `PeterHdd/pothole-detection-yolo/LICENSE` and Hugging Face card tag declare **`Apache-2.0`**.
  - Embedded `best.onnx` metadata declares **`AGPL-3.0 License (https://ultralytics.com/license)`** (Ultralytics `8.4.7`).
  - `Ryukijano/Pothole-detection-Yolov8` Hugging Face YAML tags **`openrail`**, while its `data.yaml` declares **`CC BY 4.0`** (Roboflow Universe).
- **Assessment**: CivicEye AI's `AGPL-3.0` [LICENSE](../LICENSE) and [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) properly disclose this discrepancy without stripping ONNX metadata or claiming AGPL-3.0 covers third-party assets. Add explicit attribution for **`Ryukijano/Pothole-detection-Yolov8` (`openrail` / `CC BY 4.0`, Roboflow `project-ssayl/potholes-detection-d4rma`)** in `THIRD_PARTY_NOTICES.md`.

### 2.3 Preprocessing, Threshold, NMS & Coordinate Mapping
- Verified in `backend/app/services/detection.py`:
  - `preprocess_yolov8` converts EXIF-transposed RGB PIL image to `640×640` letterbox (pad `114`), scales `[0, 1]` `float32`, NCHW.
  - `postprocess_yolov8` transposes `(5, 8400) -> (8400, 5)`, thresholds class `0` at `CONFIDENCE_THRESHOLD=0.40`, runs `cv2.dnn.NMSBoxes(..., 0.40, 0.45)`, unscales `(bx - pad_left) / scale`, `(by - pad_top) / scale`, and clamps to `[0, orig_w]` / `[0, orig_h]`.
  - *Note*: The 10-image smoke test (`4/5` potholes detected, `0/5` outdoor non-pothole false positives) is a functional check only—**not** a statistical accuracy benchmark.

---

## 3. Render Free Readiness Findings

### 3.1 Failed / Unexecuted Check
- **Docker Build (`backend/Dockerfile`)**: **NOT EXECUTED** (`docker` CLI/daemon is not installed on this Windows workstation). Container image build and Linux `512 MB` cgroup execution remain unverified until pushed to Render.

### 3.2 Empirical Local Memory & Latency Benchmark (`audit_render_perf.py`)
Measured against the real FastAPI app (`app.main:app`, single process, `intra_op_num_threads=1`, `enable_mem_pattern=False`, `INFERENCE_MAX_CONCURRENCY=1`, SQLite `:memory:` DB override):
- **Pre-startup RSS (imports loaded)**: `127.26 MB`
- **Post-startup RSS (`best.onnx` preloaded + warmed up)**: `233.57 MB`
- **6× repeated real pothole inference (`pothole_2.jpg`)**: all `200 OK`, `839.0 – 1,092.7 ms`, RSS `238.25 MB`
- **`4096×4096` valid JPEG (`262 KB`)**: `200 OK`, `1,291.6 ms`, RSS `238.64 MB`
- **`5000×2000` oversized dims**: `400 IMAGE_TOO_LARGE`, RSS `238.70 MB`
- **`>5 MB` payload**: `413 PAYLOAD_TOO_LARGE`, RSS `248.05 MB`
- **Malformed JPEG bytes**: `400 CORRUPT_IMAGE`, RSS `249.89 MB`
- **Startup & Probes**: `/health` returned `200`; `/ready` returned `503` when `DATABASE_URL` was unset with `model_loaded: True`.

### 3.3 Render Free Viability Assessment
- **RAM (`512 MB` cap)**: **Viable with `--workers 1` and `INFERENCE_MAX_CONCURRENCY=1`**, as peak RSS stayed around **`~234–250 MB`** (~262 MB safety margin), though **Image Dimension Guard Fix #2** is recommended so multi-megapixel non-square images (`5000×2000`) are rejected before pixel buffer allocation.
- **CPU (`0.1 CPU`) & Cold Starts (15-min idle)**: Local single-thread inference took `0.84–1.29s`; on Render Free's `0.1 CPU`, cold start (`~30–60s`) + throttled inference can push the first request past `60s`! Recommend warming `/health` on page mount from the frontend and raising `detectPotholes` client timeout to `90s` with an explicit waking-up retry banner.

---

## 4. Security Audit Findings

| Area | Status | Findings |
| :--- | :--- | :--- |
| **Supabase RLS (`001_schema_and_rls.sql`)** | **Issue Found** | `reports_select_own_or_admin` blocks `anon`, and `profiles_update_own_no_role_escalation` blocks role self-promotion. **HOWEVER**, `reports_update_own_pending_or_admin` lets an authenticated citizen update *any* column (`ai_detected`, `ai_confidence`, `bounding_boxes`, `image_path`, `severity_source`) on their `pending` report if calling Supabase PostgREST directly with their JWT. |
| **Private Storage (`storage.py`)** | **Pass** | Bucket `report-images` is forced `public = false`; paths use server UUIDs (`reports/{user_id}/{uuid}{ext}`); signed URLs (`300s` TTL) are generated only for owner or admin. |
| **Public Privacy (`reports.py`)** | **Pass** | `GET /api/v1/reports/public` filters strictly `status IN ('verified', 'resolved')` and returns `PublicReportItem` (no `user_id`, `image_path`, `image_url`, or `admin_notes`). |
| **JWT & RBAC (`security.py`)** | **Minor Gap** | Supports JWKS (`ES256`/`RS256`) + `HS256`, enforces `audience="authenticated"` and `require_admin`. Minor gap: if `SUPABASE_JWKS_URL` is set while `SUPABASE_URL` is empty, `issuer` check is skipped. |
| **Upload Validation (`image_validator.py`)** | **Minor Gap** | Enforces 5 MB streaming cap, extension allowlist, magic bytes, Pillow `verify()`, and EXIF stripping. Minor gap: dimension check runs *after* `exif_transpose`/`convert("RGB")`. |
| **API Input Validation (`reports.py`)** | **Minor Gap** | Blocks `severity_source="admin_verified"`, but accepts `severity_source="heuristic_bbox"` even when `detection_log_id` is omitted or `issue_type != "pothole"` (partially normalized in service for non-pothole, not for `pothole` without log). |
| **CORS & Rate Limiting (`main.py`, `rate_limit.py`)** | **Minor Gap** | Explicit CORS origins & methods (`allow_credentials=False`). Behind Render's reverse proxy, `get_remote_address` keys on proxy IP instead of `X-Forwarded-For` unless proxy-aware key function is used. |
| **Secrets Scan** | **Pass** | Zero `.env` / `.env.local` files exist; zero `SERVICE_ROLE`, `DATABASE_URL`, or `JWT_SECRET` references exist in `frontend/`. |

---

## 5. Frontend Integration Audit Findings

- **API Contract Alignment**: All 11 `apiClient` calls in `frontend/src/lib/api-client.ts` match FastAPI routes, methods, `FormData` keys, query params, and response types.
- **Map & Responsive UI**: Public map uses client-only dynamic Leaflet import with OpenStreetMap attribution and responsive layout; `BboxOverlay.tsx` preserves aspect ratio (`viewBox` matching natural/returned dimensions).
- **Issues Found**:
  1. **`AuthProvider.tsx` Silent Failure**: `error` state from failed `verifyAuth` (e.g., `401` expired token or `503` Render cold start) is stored in context but never displayed in `Navbar.tsx` or page banners, leaving users on `/dashboard` or `/reports` with a spinner or uninformative state if verification fails.
  2. **Cold-Start Timeout Margin**: `apiClient.detectPotholes` uses `60000 ms`, which may abort during a simultaneous Render 15-min cold wake + `0.1 CPU` inference.
  3. **Expired Token Handling**: On `401` from protected FastAPI routes, the client does not automatically trigger `supabase.auth.refreshSession()` or prompt re-authentication.

---

## 6. Post-Audit Fixes Implemented (2026-12-04)

1. **Supabase SQL Grants & Anti-Escalation Guard (`backend/sql/001_schema_and_rls.sql`, `002_verify_security.sql`)**:
   - Revoked `INSERT`, `UPDATE`, `DELETE` (and `anon` `SELECT`) on `public.profiles`, `public.reports`, and `public.detection_logs` from `anon` and `authenticated`; preserved `SELECT` for `authenticated` with existing owner/admin RLS policies.
   - Added `trg_guard_profile_role_change` trigger blocking `role` changes by `anon`/`authenticated`, and added `002_verify_security.sql` privilege/policy verification queries.
2. **Pre-Allocation Image Dimension Guard (`backend/app/services/image_validator.py`)**:
   - Validated `opened.size` against `[64, 4096]` immediately after opening, before `ImageOps.exif_transpose` and `.convert("RGB")`.
3. **Anti-Spoofing Proxy Rate Limiting, `severity_source`, & Strict JWT Issuer (`rate_limit.py`, `services/reports.py`, `security.py`, `render.yaml`)**:
   - Added `get_trusted_client_ip` using rightmost `trusted_proxy_hops` when `TRUST_PROXY_HEADERS=true` (preventing `X-Forwarded-For` prefix spoofing), and ignoring `X-Forwarded-For` when `false`.
   - Rejected `severity_source="heuristic_bbox"` without a valid user-owned `detection_log_id` containing detections, and recomputed `severity` server-side from `linked_log.detections`.
   - Required `resolved_jwt_issuer` (`AUTH_CONFIG_ERROR` `500` if missing) and `require: ["exp", "sub", "aud", "iss"]` on all JWT decoding paths.
4. **Frontend Reliability & Attribution (`AuthProvider.tsx`, `Navbar.tsx`, `api-client.ts`, `THIRD_PARTY_NOTICES.md`)**:
   - Added visible auth/backend-waking error banner with Retry/Sign-In actions, automatic `refreshSession()` + clean sign-out on `401`, non-blocking `GET /health` warm-up ping on mount, `90000 ms` detection timeout, and `Ryukijano/Pothole-detection-Yolov8` attribution.
5. **Remaining External Verification (Unchanged)**:
   - Run `001_schema_and_rls.sql` + `002_verify_security.sql` on live Supabase.
   - Build Docker image on Render Free and measure live `/ready`, inference latency under `0.1 CPU`, and peak RSS before declaring production deployment successful.

---

## 7. Freshly Executed Test Results (Post-Fix)

- `backend`: `.\.venv\Scripts\python.exe -m pytest -v tests/unit tests/api` -> **19 passed, 0 failed** (`4.45s`).
- `frontend`: `npx tsc --noEmit` -> **exit 0**; `npm run lint` (`eslint src`) -> **exit 0 (0 errors, 0 warnings)**; `npm run build` -> **exit 0 (11/11 routes built)**.
- `docker` / live Render: **NOT EXECUTED** (Docker unavailable locally; no external deployments performed).
