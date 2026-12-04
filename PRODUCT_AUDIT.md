# MetroLens — Product & Architecture Audit (`PRODUCT_AUDIT.md`)

**Audit Date:** 2026-12-04  
**Workspace:** `c:\Users\tasin\Desktop\civicProject`  
**Audit Scope:** Full inspection of `backend/`, `frontend/`, `backend/sql/`, `backend/tests/`, and live Supabase connectivity.

---

## 1. Executive Summary

MetroLens is a functioning modular-monolith MVP with real Supabase authentication, PostgreSQL + RLS persistence, private Storage signed URLs, and server-side ONNX Runtime (`YOLOv8s`) pothole detection. The codebase maintains strong foundational security boundaries (JWKS JWT verification, revoked client writes, server-side `DetectionLog` provenance, and in-memory EXIF-stripped image validation).

To transform MetroLens from an MVP into a production-grade Civic Infrastructure Intelligence Platform (Phases 2–10), the platform needs expanded lifecycle states + audit history, resolution evidence, 7 issue categories, performance fixes for Storage signed URL batching, a real UI component library + design tokens, map intelligence, admin command workflows, deterministic civic intelligence features, and bilingual (English + Bangla) accessibility support.

---

## 2. Live Supabase & Runtime Verification

| Component | Status (Observed 2026-12-04) | Actual State / Notes |
| :--- | :--- | :--- |
| **PostgreSQL (Supabase)** | **Connected** | Connected via IPv4 Session Pooler (`aws-0-ap-southeast-2.pooler.supabase.com:5432`). Direct host `db.elxeeeoetgeovpqqqftb.supabase.co` failed DNS resolution on Windows IPv4-only networks (`[Errno 11001] getaddrinfo failed`). |
| **Database Schema & RLS** | **Applied & Verified** | `backend/sql/001_schema_and_rls.sql` applied; `backend/sql/002_verify_security.sql` confirmed RLS enabled on `profiles`, `reports`, `detection_logs`, zero `anon` privileges, `SELECT`-only for `authenticated`, full CRUD for `postgres`, and private `report-images` bucket (`public = false`). |
| **Live Database Row Counts** | **Verified** | `profiles`: `1`, `reports`: `0`, `detection_logs`: `0`. No fake/seeded data exists. |
| **ONNX Model Runtime** | **Loaded** | `backend/models/pothole_yolov8s.onnx` (`44,746,345` bytes), `yolov8s-pothole` (`peterhdd/pothole-detection-yolov8@best.onnx`), `/ready` returns `200 OK` (`database: "connected"`, `model_loaded: true`). |
| **Backend Test Suite** | **Passing** | `backend/.venv/Scripts/python.exe -m pytest -v tests/unit tests/api` → **19 passed, 0 failed** (uses SQLite `:memory:` and `FakeStorage`/`FakeDetector` for API integration tests). |
| **Frontend Static / Build** | **Checked** | `npx tsc --noEmit` & `npm run lint` & `npm run build` executed during audit (see baseline status). |

---

## 3. Existing Backend Audit (`backend/`)

### 3.1 Endpoints Inventory (`/api/v1` + Health)

| Method & Path | Auth | Handler | Purpose & Current Behavior |
| :--- | :--- | :--- | :--- |
| `GET /health` | Public | `app/api/v1/health.py` | Liveness probe (`{"status": "ok", "service": "metrolens-api"}`). |
| `GET /ready`, `GET /health/ready` | Public | `app/api/v1/health.py` | Checks `check_db_health()` (`SELECT 1`) and `detector.is_loaded` (`200` / `503`). |
| `POST /api/v1/auth/verify` | Bearer JWT | `app/api/v1/auth.py` | Verifies Supabase JWT, auto-provisions `profiles` row (`citizen`) via `ensure_profile()`, returns role. |
| `POST /api/v1/detection/potholes` | Bearer JWT | `app/api/v1/detection.py` | Rate-limited `12/minute`. Validates upload in memory, runs CPU ONNX inference, writes `detection_logs` row, returns boxes + `heuristic_severity`. |
| `GET /api/v1/public/stats` | Public | `app/api/v1/reports.py` | Returns `{total_reports, verified_reports, resolved_reports}` from SQL `COUNT`. |
| `POST /api/v1/reports` | Bearer JWT | `app/api/v1/reports.py` | Rate-limited `10/minute`. Re-validates image, enforces `detection_log_id` ownership/single-use and `heuristic_bbox` integrity, uploads EXIF-stripped image to private bucket, creates `pending` report. |
| `GET /api/v1/reports/me` | Bearer JWT | `app/api/v1/reports.py` | Paginated (`page_size <= 50`) citizen reports filtered by `status` and `issue_type`, plus summary status counts. |
| `GET /api/v1/reports/public` | Public | `app/api/v1/reports.py` | Filters `verified`/`resolved` reports by `issue_type`, `status`, bounding box (`min_lat`/`max_lat`/`min_lng`/`max_lng`), paginated (`page_size <= 100`). Zero PII / private image paths. |
| `GET /api/v1/reports/{report_id}` | Owner / Admin | `app/api/v1/reports.py` | Returns `ReportDetail` with a `300s` signed URL. |
| `PATCH /api/v1/reports/{report_id}` | Owner (`pending`) | `app/api/v1/reports.py` | Allows editing `description`, `latitude`, `longitude`, `location_source`, `severity` only while `status == "pending"`. |
| `GET /api/v1/admin/reports` | Admin | `app/api/v1/admin.py` | Filterable by `status`, `issue_type`, `ai_detected`, `search` (`description` / `admin_notes` ILIKE), paginated (`page_size <= 100`). |
| `PATCH /api/v1/admin/reports/{report_id}/status` | Admin | `app/api/v1/admin.py` | Enforces `ALLOWED_TRANSITIONS`, updates `status`, `admin_notes`, optional `admin_verified` severity, `reviewed_by`, `reviewed_at`. |
| `GET /api/v1/admin/analytics` | Admin | `app/api/v1/admin.py` | Returns `reports_by_status`, `reports_by_issue_type`, `ai_metrics`, and 14-day `daily_counts`. |

### 3.2 Data Model (`backend/app/db/models.py` & `backend/sql/001_schema_and_rls.sql`)

- **`profiles`**: `id` (UUID PK -> `auth.users`), `full_name`, `role` (`citizen` | `admin`), `created_at`, `updated_at`.
- **`reports`**: `id`, `user_id`, `issue_type` (`pothole`, `garbage`, `waterlogging`, `other`), `description`, `image_path`, `latitude`, `longitude`, `location_source`, `ai_detected`, `user_confirmed_ai`, `ai_confidence`, `bounding_boxes` (JSONB), `severity` (`low`, `medium`, `high`), `severity_source` (`heuristic_bbox`, `user_provided`, `admin_verified`), `status` (`pending`, `under_review`, `verified`, `resolved`, `rejected`), `admin_notes`, `reviewed_by`, `reviewed_at`, `created_at`, `updated_at`.
- **`detection_logs`**: `id`, `user_id`, `report_id`, `model_name`, `model_version`, `inference_duration_ms`, `max_confidence`, `detection_count`, `detections` (JSONB), `image_width`, `image_height`, `image_mime_type`, `status`, `error_code`, `created_at`.

---

## 4. Existing Frontend Audit (`frontend/`)

### 4.1 Stack Discrepancy
- The transformation prompt mentions `shadcn/ui` in the current stack, **but `frontend/package.json` contains no `shadcn/ui`, `@radix-ui/*`, `class-variance-authority`, or `src/components/ui/` primitives**. Every component and page uses raw Tailwind CSS utility classes directly.

### 4.2 Routes & Components Inventory
- **Routes**:
  - `/` (`src/app/page.tsx`): Landing hero, live public stats (`total_reports`, `verified_reports`, `resolved_reports`), 3-step workflow, AI scope transparency box.
  - `/login`, `/register`: Supabase email/password auth.
  - `/map` (`src/app/map/page.tsx`): Public Leaflet/OpenStreetMap hazard map with `issue_type` and `status` dropdowns.
  - `/dashboard` (`src/app/dashboard/page.tsx`): Citizen summary (3 counters) + last 5 reports.
  - `/report/new` (`src/app/report/new/page.tsx`): Issue submission (4 categories, photo upload, optional AI pothole detection + confirm/reject, GPS/map pin, severity, description).
  - `/reports` (`src/app/reports/page.tsx`): Citizen report cards with `issue_type` and `status` filters (no search, no pagination UI).
  - `/reports/[id]` (`src/app/reports/[id]/page.tsx`): Report details, `BboxOverlay`, admin notes, inline edit form when `pending`.
  - `/admin` (`src/app/admin/page.tsx`): 5 status cards, issue-type breakdown, AI telemetry (ignores `daily_counts` returned by API).
  - `/admin/reports` (`src/app/admin/reports/page.tsx`): Split queue + inspection pane with status transition form.
- **Shared Components**: `AuthProvider.tsx`, `Navbar.tsx`, `BboxOverlay.tsx`, `LeafletMap.tsx` (`PublicHazardMap`, `LocationPickerMap`), `StatusBadges.tsx` (`StatusBadge`, `SeverityBadge`, `IssueTypeBadge`).

---

## 5. Identified Gaps, Bugs, Performance & Security Issues

### 5.1 Incomplete Features vs. Target Platform
1. **Issue Categories (Phase 3B)**: Missing `broken_streetlight`, `damaged_sidewalk`, and `road_sign_damage` in DB `CHECK` constraint, Pydantic `IssueType`, TS `IssueType`, and UI selectors.
2. **Issue Lifecycle & Audit History (Phase 5)**:
   - Missing `in_progress` status and standardized `submitted` / `pending` lifecycle alignment.
   - No `report_status_history` table or timeline API; `reports` only stores latest `reviewed_by` / `reviewed_at` / `admin_notes`.
   - No resolution evidence fields (`resolution_image_path`, `resolution_notes`, `resolved_at`, `assigned_team`).
3. **Citizen Experience (Phase 3)**:
   - `/dashboard` lacks nearby public issues (opt-in geolocation) and full status overview.
   - `/report/new` lacks a pre-submit **Preview & Confirmation** step, lacks a post-submit tracking ID confirmation screen (redirects directly to `/reports/[id]`), and lacks duplicate proximity warning.
   - `/reports` lacks search input and pagination controls (`page > 1` is unreachable in UI).
   - `/reports/[id]` lacks status timeline, map pin preview, and resolution evidence display.
4. **Public Map Intelligence (Phase 4)**:
   - Missing severity filter, area/text search, map/list view toggle, interactive issue detail drawer/panel, marker clustering, responsive full-height workspace, and structured color/icon legend.
5. **Admin Command Center (Phase 6)**:
   - Missing dedicated admin navigation/sidebar, area-based distribution, trend chart (even though `daily_counts` already exists in `/api/v1/admin/analytics`), team assignment, resolution evidence upload, and pagination UI.
6. **Intelligence Features (Phase 7)**:
   - No duplicate proximity detection (`check-duplicates`).
   - No community verification (`report_verifications` + duplicate-vote prevention).
   - No rule-based priority score (`priority_score`, `priority_level`, `priority_reasons`).
   - No area health indicator endpoint/UI.
   - No in-app `notifications` table, triggers/creation on status transitions, or notification center UI.
7. **Bangla & Accessibility (Phase 8)**:
   - Zero localization architecture (`en` / `bn`), no `Noto Sans Bengali` font setup, and multiple `<label>`/`htmlFor` and focus-ring gaps.

### 5.2 Performance Issues
1. **N+1 Signed URL HTTP Calls (`backend/app/services/reports.py`, `admin.py`)**: `list_my_reports` and `list_admin_reports` call `storage.create_signed_url()` individually per report row in a loop (up to 20–100 sequential HTTP calls to Supabase Storage per API request). Fix: batch via `create_signed_urls(paths, ttl)` with fallback.
2. **In-Memory Daily Aggregation (`backend/app/services/admin.py`)**: `get_admin_analytics` fetches all `created_at` rows from the last 14 days and buckets them in Python instead of SQL `GROUP BY DATE(created_at)`.
3. **Three Separate Queries in `get_public_stats`**: Can be collapsed into a single `SELECT COUNT(*), COUNT(*) FILTER (...)` query.
4. **Sequential `requests` in `check_db_health()` / `PublicMapPage`**: `PublicMapPage` fetches `page_size=100` without bounding-box viewport filtering or clustering, which will degrade as report volume grows.
5. **Render Free 512 MB Constraint**: Any new Python packages (e.g., for clustering or geometry) must avoid heavy native dependencies—pure-Python Haversine distance (`math`) and SQL bounding boxes preserve the tight memory budget.

### 5.3 Security & Reliability Issues
1. **CORS Headers Missing on Unhandled 500s (`backend/app/main.py`)**: Observed live during audit—`CORSMiddleware` sits inside Starlette's `ServerErrorMiddleware`, so unhandled exceptions (e.g., DB `UndefinedTable` or `OperationalError`) return HTTP `500` without `Access-Control-Allow-Origin`, surfacing as misleading browser CORS errors. Fix: add a global `@app.exception_handler(Exception)` returning `error_response(500, "INTERNAL_ERROR", ...)` inside FastAPI so `CORSMiddleware` always attaches CORS headers.
2. **Leaflet Popup HTML Interpolation (`frontend/src/components/LeafletMap.tsx`)**: `bindPopup` builds an HTML string with `r.description` only partially escaped (`&`, `<`, `>`—missing `"` and `'`). Replace string interpolation with DOM node construction (`document.createElement` + `textContent`) or a React detail panel.
3. **Missing Rate Limits on Public & Auth-Adjacent Endpoints**: Currently only `/detection/potholes` (`12/min`) and `POST /reports` (`10/min`) have `@limiter.limit(...)`. Public search, duplicate check, and community verification endpoints should also be rate-limited.
4. **Hardcoded Status/Type Strings Without `status` Transition Validation in UI**: Admin UI exposes all 5 statuses in `<select>` regardless of `ALLOWED_TRANSITIONS`, leading to avoidable `409` errors.
5. **Missing `public/stats` Error State on `/`**: On `/` (`LandingPage`), failed stats show `—` silently, whereas `/map` shows a generic network message even on HTTP `500`.
