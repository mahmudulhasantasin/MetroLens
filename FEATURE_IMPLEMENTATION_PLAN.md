# MetroLens — Feature Implementation Plan (`FEATURE_IMPLEMENTATION_PLAN.md`)

**Plan Date:** 2026-12-04  
**Scope:** Incremental upgrade across Phases 2–10 grouped into Priorities 1, 2, and 3, preserving all existing functionality, security boundaries, and Render Free (512 MB / 0.1 CPU) + Vercel deployment constraints.

---

## Guiding Constraints
- **API Prefix:** Keep `/api/v1` (plus `/health`, `/ready`, `/health/ready`).
- **Zero Paid Services:** Pure-Python/SQL geometry (Haversine proximity, bounding-box queries, deterministic rules), free OpenStreetMap tiles, existing Supabase Free & ONNX CPU setup.
- **Security & Provenance:** FastAPI owns writes, Storage signed URLs, status transitions, and role checks (`profiles.role = 'admin'`). Client-side `anon`/`authenticated` remain `SELECT`-only under RLS. No `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, or `SUPABASE_JWT_SECRET` in `frontend/`.
- **AI Honesty:** YOLOv8s ONNX runs **only** for `pothole`; non-pothole categories remain manual (`ai_detected = false`); heuristic bounding-box severity stays labeled `heuristic_bbox`; rule-based priority stays labeled `rule_based` (never AI).
- **Database Migrations:** Additive, reversible SQL migration files (`backend/sql/003_*.sql`, `004_*.sql`) reviewed before execution against live Supabase.

---

## Priority 1 — Design System, Citizen Experience, Public Map & Report Tracking

### 1.1 Backend Foundation & Performance Fixes (`backend/`)
- **CORS & Global Error Safety (`app/main.py`)**: Add global `Exception` handler returning structured `error_response(500, "INTERNAL_ERROR", ...)` inside FastAPI so `CORSMiddleware` always emits `Access-Control-Allow-Origin`.
- **Signed URL Batching (`app/services/storage.py`, `reports.py`, `admin.py`)**: Replace per-row `create_signed_url()` loops in `list_my_reports` and `list_admin_reports` with batched `create_signed_urls()` calls (+ safe fallback for single-item/mock storage).
- **Query Optimization**: Collapse `get_public_stats` into a single conditional-count SQL query; move `daily_counts` aggregation in `get_admin_analytics` to SQL `DATE_TRUNC`/`GROUP BY`.
- **7 Issue Categories (`app/schemas/report.py`, `backend/sql/003_...sql`)**:
  - Expand `IssueType` to: `pothole`, `waterlogging`, `garbage`, `broken_streetlight`, `damaged_sidewalk`, `road_sign_damage`, `other`.
  - Add optional `area_name` (`varchar(120)`) on `reports` for area search & area health without external paid geocoding APIs.
- **Nearby Public Issues (`GET /api/v1/reports/public`)**: Add optional `severity`, `search` (area/description), and `lat`/`lng`/`radius_km` proximity filter for Citizen Dashboard & Public Map.

### 1.2 Design System & Core UI Primitives (`frontend/src/`)
- **Fonts & Theme (`app/layout.tsx`, `app/globals.css`)**:
  - Load `Plus_Jakarta_Sans`, `Noto_Sans_Bengali`, and `JetBrains_Mono` via `next/font/google`.
  - Wire CSS variables (`--bg`, `--surface`, `--fg`, `--muted`, `--border`, `--accent`, status tokens) for clean Light & Dark modes (`ThemeProvider` with `localStorage` persistence + `prefers-color-scheme`).
- **Reusable UI Library (`src/components/ui/`)**:
  - `Button`, `Card`, `Badge`, `Input`, `Select`, `Textarea`, `Skeleton`, `EmptyState`, `PageHeader`, `ConfirmDialog`, `ToastProvider`, `AuthGate`.
  - Global `app/not-found.tsx` and `app/error.tsx`.
- **Centralized Metadata (`src/lib/constants.ts`)**: Shared definitions for all 7 issue categories (labels, icons, AI eligibility, marker colors), 6 lifecycle statuses, and severity badges.

### 1.3 Citizen Experience & Public Map (`frontend/src/app/`)
- **Citizen Dashboard (`/dashboard`)**:
  - Real summary cards (`Total`, `Submitted`, `Under Review`, `Verified`, `In Progress`, `Resolved`), visual status distribution bar, quick report CTA, recent reports, and opt-in geolocation **Nearby Verified Public Issues** card.
- **Smart Issue Reporting (`/report/new`)**:
  - Clean multi-step flow: Category (7 options) → Photo Upload + Optional Pothole-Only AI Screening (`BboxOverlay` + Confirm/Reject) → Pin Location (`GPS` / Map + optional Area/Landmark) & Severity/Description → **Preview Step** → Submit → **Confirmation View** with copyable Report Tracking ID.
- **My Reports & Details (`/reports`, `/reports/[id]`)**:
  - `/reports`: Search box, category & status filters, pagination controls, skeleton & empty states.
  - `/reports/[id]`: Full status timeline, mini location map preview, submitted evidence (`BboxOverlay`), and resolution evidence block (when resolved/available).
- **Public Map Intelligence (`/map`)**:
  - Full-height responsive split workspace, category + status + severity filters, area/keyword search, **Map / List toggle**, clustered markers (`leaflet` lightweight grouping or `supercluster`/grid clustering without heavy bloat), slide-over **Issue Detail Drawer** (DOM-safe, zero raw HTML string interpolation), and accessible icon + color legend.

---

## Priority 2 — Issue Lifecycle, Audit History & Admin Command Center

### 2.1 Database Migration (`backend/sql/003_lifecycle_and_history.sql`)
- **Lifecycle Statuses**: Update `reports.status` constraint to `submitted`, `under_review`, `verified`, `in_progress`, `resolved`, `rejected` (migrating existing `pending` rows to `submitted`).
- **Resolution & Assignment Columns on `reports`**:
  - `assigned_team text` (nullable)
  - `resolution_notes text` (nullable)
  - `resolution_image_path text` (nullable, stored in private `report-images` bucket under `resolutions/{report_id}/...`)
  - `resolved_at timestamptz` (nullable)
  - `area_name text` (nullable)
- **Status Audit Table (`public.report_status_history`)**:
  - `id uuid PK`, `report_id uuid FK -> reports`, `changed_by uuid FK -> profiles`, `from_status text`, `to_status text`, `notes text`, `assigned_team text`, `created_at timestamptz`.
  - RLS: `anon` zero access; `authenticated` `SELECT` if owner of parent `report` or `is_admin()`; all writes owned by FastAPI.

### 2.2 Backend Lifecycle & Admin APIs (`backend/app/`)
- **State Machine (`app/services/admin.py`)**:
  - `submitted` → `{"under_review", "verified", "rejected"}`
  - `under_review` → `{"verified", "in_progress", "rejected"}`
  - `verified` → `{"in_progress", "resolved", "rejected"}`
  - `in_progress` → `{"resolved", "verified", "rejected"}`
  - `resolved` → `{"under_review"}`
  - `rejected` → `{"under_review"}`
- **Resolution Evidence Upload (`POST /api/v1/admin/reports/{id}/resolution-evidence` or multipart support on status update)**: Admin uploads EXIF-stripped resolution photo to private Storage + notes; `GET /api/v1/reports/{id}` and `/admin/reports` return `resolution_image_url` (`300s` signed URL) and `status_history` timeline.
- **Citizen Edit Rule**: Citizens can edit `description`, coordinates, `area_name`, `severity` only while `status == "submitted"`.
- **Admin Analytics (`GET /api/v1/admin/analytics`)**: Include `in_progress`, `submitted`, `area_distribution` (top areas by report count), `category_distribution` (all 7 categories), and SQL-aggregated 14-day `daily_counts`.

### 2.3 Admin Command Center UI (`frontend/src/app/admin/`)
- **Admin Shell & Sidebar**: Dedicated responsive sidebar linking Overview (`/admin`), Moderation Queue (`/admin/reports`), and Public Map (`/map`).
- **Admin Dashboard (`/admin`)**: Status KPI cards, category distribution bars, area distribution table, 14-day submission trend visualization, and ONNX telemetry card.
- **Moderation Queue (`/admin/reports`)**: Search, status/category/AI filters, pagination, valid-transition-only status selector, team assignment input, internal notes, resolution evidence upload, status history timeline, and confirmation dialog before `Reject`/`Resolve`.

---

## Priority 3 — Civic Intelligence Features, Bangla Localization & Hardening

### 3.1 Database Migration (`backend/sql/004_intelligence_and_notifications.sql`)
- **`public.report_verifications`**: `(id, report_id FK, user_id FK, created_at)` with `UNIQUE (report_id, user_id)` to prevent duplicate votes. RLS: `authenticated` `SELECT` (or public count via FastAPI), FastAPI owns mutations.
- **`public.notifications`**: `(id, user_id FK, report_id FK, event_type, title, message, is_read, created_at)` with partial/unique deduplication index or idempotent insert guard on `(user_id, report_id, event_type, created_at/transition_id)`. RLS: owner `SELECT` only; FastAPI owns `mark_read` / inserts.
- **`reports` priority fields** (computed server-side deterministically): `priority_score integer`, `priority_level text`, `priority_reasons jsonb` (or computed dynamically/stored cleanly on create/update).

### 3.2 Intelligence Features (`backend/app/` + `frontend/`)
1. **Duplicate Issue Warning**:
   - `GET /api/v1/reports/check-duplicates?issue_type=...&lat=...&lng=...` (rate-limited, authenticated): Uses bounding box prefilter + Python Haversine (`<= 150m`, active/non-rejected reports, same category) returning anonymized nearby matches (ID, status, distance_m, created_at — zero PII) before submission.
2. **Community Verification**:
   - `POST /api/v1/reports/{report_id}/verify` & `DELETE /api/v1/reports/{report_id}/verify` (authenticated): Allows citizens to confirm existing `verified`/`in_progress` public issues (`UNIQUE (report_id, user_id)`), returning updated verification count.
3. **Smart Priority (Rule-Based)**:
   - Deterministic scoring helper combining severity (`high=45`, `medium=25`, `low=10`), age (`+2/day` up to `25`), category weight (e.g. `pothole`/`waterlogging`/`broken_streetlight`), and community verifications (`+5` each, capped at `20`), exposing transparent `priority_reasons` array labeled **Rule-based priority** (never AI).
4. **Area Health Indicator**:
   - `GET /api/v1/public/area-health`: Aggregates public `verified`/`in_progress`/`resolved` counts by `area_name` with explicit methodology text (`"Based strictly on approved MetroLens reports per area; not an official municipal rating"`).
5. **In-App Notifications**:
   - Triggered inside `transition_report_status` whenever status changes (deduplicated per status transition ID); endpoints `GET /api/v1/notifications`, `PATCH /api/v1/notifications/{id}/read`, `POST /api/v1/notifications/read-all`; notification bell + dropdown in `Navbar`.

### 3.3 Bangla & English Localization + Accessibility (`frontend/src/lib/i18n/`)
- Lightweight typed `LocaleProvider` (`en` | `bn`) persisted in `localStorage` with `EN / বাংলা` switcher in `Navbar` and `document.documentElement.lang` updates.
- Translate navigation, headings, form labels, statuses, 7 categories, empty/error states, and AI transparency notices while keeping technical identifiers, DB fields, and API routes untouched.

---

## Testing & Verification Matrix (Per Priority Gate)
After **each** priority:
1. `backend/.venv/Scripts/python.exe -m pytest -v tests/unit tests/api` (adding unit & integration tests for every new endpoint, state machine rule, duplicate Haversine logic, verification uniqueness, notification deduplication, priority rules, and RBAC/RLS checks).
2. `cd frontend && npx tsc --noEmit && npm run lint && npm run build`.
3. Browser verification on desktop & mobile viewports against running FastAPI + Next.js + live Supabase.
4. Synchronize `README.md`, `docs/`, `.context-engine/`, `PRODUCT_CHANGELOG.md`, and `IMPLEMENTATION_STATUS.md`.
