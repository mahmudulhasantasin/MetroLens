<div align="center">

# METROLENS

### See Your City. Improve Your City.

**AI-Powered Urban Intelligence Platform**

MetroLens is an open-source civic infrastructure monitoring platform that helps citizens report road hazards with server-side AI pothole screening, human-in-the-loop confirmation, geolocation, a privacy-preserving public map, and an admin verification workflow.

[![License: AGPL v3](https://img.shields.io/badge/License-AGPLv3-blue.svg)](LICENSE)
[![Python](https://img.shields.io/badge/Python-3.12%20%7C%203.14-3776AB?logo=python&logoColor=white)](backend/requirements.txt)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115%2B-009688?logo=fastapi&logoColor=white)](backend/app/main.py)
[![Next.js](https://img.shields.io/badge/Next.js-App%20Router-000000?logo=nextdotjs&logoColor=white)](frontend/package.json)
[![ONNX Runtime](https://img.shields.io/badge/ONNX%20Runtime-CPU-005CED)](backend/app/services/detection.py)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%7C%20Auth%20%7C%20Storage-3ECF8E?logo=supabase&logoColor=white)](backend/sql/001_schema_and_rls.sql)

**Repository:** [github.com/mahmudulhasantasin/MetroLens](https://github.com/mahmudulhasantasin/MetroLens) · **Status:** Priorities 1–3 Pushed (`main`) & Supabase Migrations `001`–`005` Applied

</div>

---

## Table of Contents

- [Project Preview](#project-preview)
- [The Problem](#the-problem)
- [Our Solution](#our-solution)
- [Key Features](#key-features)
- [How It Works](#how-it-works)
- [System Architecture](#system-architecture)
- [AI & Detection Pipeline](#ai--detection-pipeline)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [API Documentation](#api-documentation)
- [Security & Privacy](#security--privacy)
- [Limitations & Roadmap](#limitations--roadmap)
- [Testing](#testing)
- [Deployment](#deployment)
- [Contributing](#contributing)
- [License & Third-Party Notices](#license--third-party-notices)
- [Acknowledgements & Contact](#acknowledgements--contact)

---

## Project Preview

> Screenshots have not been captured yet. See [docs/screenshots/README.md](docs/screenshots/README.md) for the exact views and capture instructions once your Supabase, Render, and Vercel instances are running.

| View | Planned Preview Asset | Purpose |
| :--- | :--- | :--- |
| **AI Pothole Screening** | `docs/screenshots/02-ai-detection.png` | Uploaded photo with SVG bounding-box overlay, confidence score, and Confirm/Reject controls |
| **Public Hazard Map** | `docs/screenshots/03-public-map.png` | Interactive Leaflet + OpenStreetMap showing verified and resolved hazards only |
| **Admin Moderation** | `docs/screenshots/05-admin-moderation.png` | Evidence inspection via short-lived signed URLs, status transitions, and notes |
| **Admin Analytics** | `docs/screenshots/06-admin-analytics.png` | Live SQL counts by status/type and ONNX inference telemetry |

---

## The Problem

Urban commuters encounter potholes, open waterlogging, and roadside waste daily, yet civic reporting workflows often break down before action can happen:

- **Unstructured reports**: Blurry or unverified photos arrive without consistent hazard classification or precise map coordinates.
- **High triage overhead**: Moderators must manually inspect every raw submission before any hazard can be trusted.
- **Opaque status & privacy risks**: Citizens lack visibility into report progress, while naive public maps risk leaking reporter identities or private image files.

---

## Our Solution

**MetroLens** bridges citizen reporting and structured civic moderation through a modular monolith with explicit data provenance:

1. **AI-Assisted Pothole Screening**: Citizens upload a road photograph; the FastAPI backend executes server-side ONNX Runtime pothole detection (`YOLOv8s`) and returns bounding boxes, confidence scores, and a transparent `heuristic_bbox` severity suggestion.
2. **Human-in-the-Loop Confirmation**: Citizens explicitly **confirm** or **reject** the AI detection before submitting—preventing blind trust in automated predictions.
3. **Clear Separation of AI vs. Manual Reports**: Non-pothole hazards (`garbage`, `waterlogging`, `other`) are submitted as **manual citizen reports** (`ai_detected = false`) and are never presented as AI-detected classes.
4. **Admin Verification Before Public Visibility**: Only reports transitioned to `verified` or `resolved` by an administrator appear on the public OpenStreetMap view, with zero reporter PII or private storage paths exposed.

---

## Key Features

Every feature below is implemented and verified in the current repository:

- **Server-Side ONNX Pothole Detection**: Preloaded ONNX Runtime CPU singleton running single-class pothole detection (`POST /api/v1/detection/potholes`) with `detection_logs` audit persistence.
- **In-Memory Image Validation**: Validates file extension, size (`<= 5 MB`), magic bytes (`JPEG`, `PNG`, `WEBP`), pre-decode image dimensions (`64..4096` px), and Pillow decoding in memory while stripping EXIF metadata.
- **Bounding-Box Visualization & Confirmation**: Responsive SVG bounding-box overlay (`BboxOverlay`) scaled to image dimensions with explicit Confirm / Reject citizen controls.
- **GPS & Interactive Map Pinning**: Browser Geolocation API capture or manual click-to-pin coordinate selection on Leaflet + OpenStreetMap (`LocationPickerMap`).
- **Privacy-Preserving Public Issue Map**: Filterable Leaflet map (`/map`) displaying only `verified` and `resolved` hazards without exposing `user_id`, `admin_notes`, or private image URLs.
- **Citizen Dashboard & Report Management**: Summary metrics (`/dashboard`), filterable report history (`/reports`), report details (`/reports/[id]`) with append-only lifecycle timeline, rule-based priority explanation, resolution evidence preview, and citizen editing locked once status leaves `submitted`/`pending`.
- **Admin Command Center & Moderation Lifecycle**: Role-protected overview (`/admin`) with live SQL counts, category/severity/area distributions, and ONNX telemetry; moderation queue (`/admin/reports`) enforcing `submitted → under_review → verified → in_progress → resolved` (or `rejected` with mandatory reason), private resolution evidence uploads, and `300s` signed URLs.
- **Civic Intelligence & Bilingual Support**: Proximity duplicate check (`GET /api/v1/reports/check-duplicates`), authenticated public community confirmations (`POST`/`DELETE /api/v1/reports/{id}/verify`), explainable `rule_based` priority (`0–100`, explicitly labeled Not AI), non-official public Area Health Overview (`/api/v1/public/area-health`), deduplicated in-app notifications (`/api/v1/notifications`), and interactive `EN` / `বাংলা` (`Noto Sans Bengali`) UI switching.
- **Supabase Authentication & Database Hardening**: JWT verification via JWKS (`ES256`/`RS256` with configurable `HS256` fallback), strict issuer/audience checks, and direct-write revocation on PostgreSQL tables for `anon`/`authenticated`.

---

## How It Works

```mermaid
sequenceDiagram
    actor Citizen
    participant Web as Next.js Frontend
    participant API as FastAPI Backend
    participant ONNX as ONNX Runtime (YOLOv8s)
    participant Supa as Supabase (Auth / PG / Storage)
    actor Admin

    Citizen->>Web: Sign in via Supabase Auth
    Web->>API: POST /api/v1/auth/verify (Bearer JWT)
    API->>Supa: Verify JWKS & ensure citizen profile
    Citizen->>Web: Upload road photo (pothole mode)
    Web->>API: POST /api/v1/detection/potholes
    API->>ONNX: Validate in memory + 640x640 inference + NMS
    ONNX-->>API: Bounding boxes & confidence scores
    API->>Supa: Log run in detection_logs (returns detection_log_id)
    API-->>Web: Detections + heuristic_severity
    Citizen->>Web: Confirm/Reject AI + pick GPS/Map pin + Submit
    Web->>API: POST /api/v1/reports (multipart + detection_log_id)
    API->>Supa: Upload EXIF-stripped image to private Storage + insert pending report
    Admin->>Web: Open /admin/reports & inspect signed image URL
    Admin->>API: PATCH /api/v1/admin/reports/{id}/status (verified)
    API->>Supa: Update status & reviewed_by
    Note over Web,API: Public visitors view verified/resolved pins via GET /api/v1/reports/public
```

---

## System Architecture

MetroLens uses a **modular monolith** architecture so a single backend service owns all business rules, image validation, AI inference, Storage mutations, and moderation transitions:

```mermaid
flowchart LR
    Visitor["Public Visitor / Citizen / Admin (Browser)"]

    subgraph Frontend["Vercel (Next.js App Router)"]
        UI["TypeScript + Tailwind CSS UI\n& Client-Only Leaflet Maps"]
    end

    subgraph Backend["Render Web Service (FastAPI, 1 Worker, 512 MB)"]
        Router["API v1 Routers\n(/auth, /detection, /reports, /admin)"]
        Security["JWKS/JWT & RBAC Guard\n+ Proxy-Safe Rate Limiter"]
        Validator["In-Memory Image Validator\n(Magic Bytes, Dims, EXIF Strip)"]
        Detector["ONNX Runtime Singleton\n(Concurrency=1, Mem-Hardened)"]
        Services["Report, Storage & Admin Services"]
    end

    subgraph Supabase["Supabase Platform"]
        Auth["Supabase Auth (JWKS)"]
        DB["PostgreSQL + RLS\n(profiles, reports, detection_logs)"]
        Storage["Private Bucket\n(report-images)"]
    end

    Visitor -->|"HTTPS"| UI
    UI -->|"Sign In / Session"| Auth
    UI -->|"HTTPS REST + Bearer JWT"| Router
    Router --> Security
    Security -->|"JWKS"| Auth
    Router --> Validator --> Detector
    Detector -->|"Telemetry"| DB
    Router --> Services
    Services -->|"CRUD / Analytics"| DB
    Services -->|"Upload / 300s Signed URL"| Storage
```

### Component Responsibilities
- **Frontend (`frontend/`)**: Handles Supabase client sign-in/up, image preview, bounding-box SVG overlays, Leaflet maps, and typed REST calls via `apiClient` (no privileged database or Storage keys exist in browser code).
- **Backend (`backend/`)**: Verifies JWTs, enforces role checks (`citizen` vs `admin`), validates uploads in `BytesIO` (never persisting uploads to local disk), executes ONNX inference, manages private Supabase Storage objects, and enforces the report status state machine.
- **Supabase**: Provides Auth, PostgreSQL (with RLS and revoked direct client writes), and private object storage (`report-images`).

---

## AI & Detection Pipeline

MetroLens performs server-side CPU inference using **ONNX Runtime** (`CPUExecutionProvider`) without importing `ultralytics` or `torch` at runtime.

1. **Model Artifact**: [`peterhdd/pothole-detection-yolov8`](https://huggingface.co/peterhdd/pothole-detection-yolov8) (`best.onnx`, ~42.7 MB, YOLOv8s single-class `0: pothole`).
2. **Tensor Contract**:
   - **Input**: `images` — `float32[1, 3, 640, 640]` (RGB normalized to `[0, 1]`, NCHW, aspect-preserving letterbox padded with constant `114`).
   - **Output**: `output0` — `float32[1, 5, 8400]` (`[cx, cy, w, h, pothole_score]` across 8,400 predictions, `nms=False`).
3. **Postprocessing**:
   - Filters predictions above `CONFIDENCE_THRESHOLD` (default `0.40`).
   - Runs `cv2.dnn.NMSBoxes` with `NMS_IOU_THRESHOLD` (default `0.45`).
   - Unpads and rescales bounding boxes back to original `(width, height)` pixel coordinates.
4. **Heuristic Severity (`heuristic_bbox`)**:
   - Computes an initial `low` / `medium` / `high` badge from bounding-box area ratio (`< 2%` = `low`, `2%–8%` = `medium`, `>= 8%` or `>= 4` boxes = `high`).
   - Explicitly labeled **`heuristic_bbox`**—not a depth or structural AI prediction—and recomputed server-side from the linked `detection_logs` record on submission.

### Honest Limitations & Functional Smoke Check
- **Single-class AI**: Only `pothole` uses AI screening; `garbage`, `waterlogging`, and `other` are manual reports.
- **Environmental sensitivity**: Recall degrades in low light, glare, shadows, motion blur, or water-filled potholes.
- **Smoke check vs. benchmark**: On a 10-image local CPU smoke test (`5` pothole photos from `keremberke/pothole-segmentation` + `5` non-pothole outdoor scenes, `conf=0.40`, `intra_op_num_threads=1`), the active model detected **4/5** potholes (`0.4492–0.7702`, missing 1) with **0/5** false positives (`1,209–1,524 ms` per image). **10 images are a functional smoke check only—not a statistical accuracy benchmark.** See [docs/TESTING_RESULTS.md](docs/TESTING_RESULTS.md).

---

## Technology Stack

Only dependencies actually present in `frontend/package.json`, `backend/requirements.txt`, and infrastructure files are listed:

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | Next.js (`16.5`, App Router) & React (`19.3`) | Routing, SSR/static pages, client views |
| | TypeScript (`5.8`) | Strict static typing across DTOs and UI |
| | Tailwind CSS (`4.1`) & `lucide-react` | Responsive styling, utility classes, icons |
| | Leaflet (`1.9`) & OpenStreetMap | Client-side public hazard map and location picker |
| | `@supabase/supabase-js` | Browser auth session management |
| **Backend** | Python (`3.12` container / `3.14` local) & FastAPI | Versioned REST API (`/api/v1`) and OpenAPI docs |
| | Pydantic v2 & `pydantic-settings` | Request/response schemas and env config |
| | SQLAlchemy (`2.x`) & `psycopg` | ORM models, transactions, SQL analytics |
| | PyJWT (`[crypto]`) | Asymmetric JWKS (`ES256`/`RS256`) & `HS256` JWT verification |
| | `slowapi` | Proxy-aware in-memory rate limiting |
| | `supabase` Python client | Private Storage uploads & short-lived signed URLs |
| **AI / Vision** | ONNX Runtime (`CPUExecutionProvider`) | Server-side pothole inference singleton |
| | Pillow, NumPy, `opencv-python-headless` | In-memory decoding, EXIF stripping, letterbox, NMS |
| **Platform** | Supabase | PostgreSQL + RLS, Auth, Private Storage |
| | Render & Vercel | Planned Free-tier backend & frontend hosting |

---

## Project Structure

```text
MetroLens/
├── LICENSE                           # GNU AGPL-3.0 license
├── THIRD_PARTY_NOTICES.md            # Third-party model, dataset, and OSM notices
├── render.yaml                       # Render Free Docker Web Service blueprint
├── backend/
│   ├── .env.example                  # Backend env variable template
│   ├── Dockerfile                    # Single-worker FastAPI + ONNX container
│   ├── requirements.txt              # Python runtime & test dependencies
│   ├── app/
│   │   ├── main.py                   # FastAPI entrypoint, CORS, lifespan preload
│   │   ├── core/                     # Config, logging, errors, JWKS security, rate limit
│   │   ├── db/                       # SQLAlchemy engine, ORM models
│   │   ├── schemas/                  # Pydantic v2 DTOs
│   │   ├── services/                 # Image validator, ONNX detector, storage, reports, admin
│   │   └── api/v1/                   # Health, auth, detection, reports, admin routers
│   ├── scripts/
│   │   ├── download_model.py         # Fetches peterhdd/pothole-detection-yolov8 best.onnx
│   │   └── smoke_test_model.py       # 10-image local ONNX smoke check
│   ├── sql/
│   │   ├── 001_schema_and_rls.sql    # Tables, indexes, triggers, grants, RLS, private bucket
│   │   └── 002_verify_security.sql   # Post-migration privilege & policy verification queries
│   └── tests/
│       ├── unit/                     # Image validation, YOLOv8 math, JWT & rate-limit tests
│       └── api/                      # End-to-end citizen/admin/public API flow tests
├── frontend/
│   ├── .env.example                  # Frontend public env variable template
│   ├── package.json                  # Next.js, React, Leaflet, Tailwind scripts
│   └── src/
│       ├── app/                      # /, /login, /register, /dashboard, /map, /report/new, /reports, /admin
│       ├── components/               # AuthProvider, Navbar, BboxOverlay, LeafletMap, StatusBadges
│       └── lib/                      # api-client.ts, supabase.ts, types.ts
└── docs/                             # Architecture, DB, API, security, audit, and roadmap docs
```

---

## Getting Started

### Prerequisites
- **Python** `3.12+` (verified locally on `3.14.4`)
- **Node.js** `20+` & **npm** (verified locally on Node `v24.22.3` / npm `11.19.1`)
- A **Supabase** project (free tier works)

### 1. Clone the Repository
```bash
git clone https://github.com/mahmudulhasantasin/MetroLens.git
cd MetroLens
```

### 2. Configure Supabase Database & Storage
1. Open your Supabase project's **SQL Editor** and run [backend/sql/001_schema_and_rls.sql](backend/sql/001_schema_and_rls.sql).
2. Run [backend/sql/002_verify_security.sql](backend/sql/002_verify_security.sql) to verify RLS, revoked write grants, and private `report-images` bucket status.
3. After registering your user account, promote an admin via SQL:
   ```sql
   update public.profiles set role = 'admin' where id = '<ADMIN_USER_UUID>';
   ```

### 3. Backend Setup (FastAPI + ONNX)
```bash
cd backend
python -m venv .venv
# Linux/macOS: source .venv/bin/activate
# Windows PowerShell: .\.venv\Scripts\Activate.ps1

pip install -r requirements.txt
python scripts/download_model.py
```
Copy `backend/.env.example` to `backend/.env`, fill in your Supabase credentials, and start the API:
```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### 4. Frontend Setup (Next.js)
```bash
cd frontend
npm install
```
Copy `frontend/.env.example` to `frontend/.env.local`, populate `NEXT_PUBLIC_*` values, and start the dev server:
```bash
npm run dev
```
Open `http://localhost:3000`.

---

## Environment Variables

> Never commit `.env` or `.env.local` files. Keep `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, and `SUPABASE_JWT_SECRET` strictly on the backend.

### Backend (`backend/.env.example`)

| Variable | Visibility | Purpose |
| :--- | :--- | :--- |
| `DATABASE_URL` | **Server Secret** | Supabase PostgreSQL connection string (Pooler or Direct) |
| `SUPABASE_URL` | Server Config | Supabase project base URL (`https://<ref>.supabase.co`) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server Secret** | Used exclusively by `storage.py` for private bucket uploads & 300s signed URLs |
| `SUPABASE_JWKS_URL` | Server Config | Optional override; defaults to `{SUPABASE_URL}/auth/v1/.well-known/jwks.json` |
| `SUPABASE_JWT_SECRET` | **Server Secret** | Required only if project uses legacy `HS256` tokens |
| `SUPABASE_JWT_ALGORITHM` | Server Config | `ES256` (default) or `HS256` |
| `SUPABASE_JWT_ISSUER` | Server Config | Optional explicit JWT `iss` override |
| `SUPABASE_STORAGE_BUCKET` | Server Config | Private bucket name (`report-images`) |
| `CORS_ORIGINS` | Server Config | Comma-separated allowed frontend origins |
| `TRUST_PROXY_HEADERS` / `TRUSTED_PROXY_HOPS` | Server Config | `false` locally; `true` + `1` behind Render's edge proxy |
| `MODEL_PATH` / `MODEL_NAME` / `MODEL_VERSION` | Server Config | Local ONNX file path (`./models/pothole_yolov8s.onnx`) & log metadata |
| `TARGET_CLASS_ID` / `CONFIDENCE_THRESHOLD` / `NMS_IOU_THRESHOLD` | Server Config | `0`, `0.40`, `0.45` |
| `MAX_UPLOAD_SIZE_MB` / `INFERENCE_TIMEOUT_SECONDS` / `INFERENCE_MAX_CONCURRENCY` / `ORT_INTRA_OP_THREADS` | Server Config | `5`, `30`, `1`, `1` |

### Frontend (`frontend/.env.example`)

| Variable | Visibility | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public Browser | Supabase project URL for client auth |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public Browser | Supabase anonymous key (write-restricted by SQL grants & RLS) |
| `NEXT_PUBLIC_API_BASE_URL` | Public Browser | FastAPI backend base URL (e.g., `http://localhost:8000`) |

---

## API Documentation

FastAPI's interactive **Swagger UI** (`/docs`) and **OpenAPI schema** (`/openapi.json`) are enabled by default in [backend/app/main.py](backend/app/main.py).

| Method & Path | Auth | Purpose |
| :--- | :--- | :--- |
| `GET /health` | Public | Liveness probe (`{"status": "ok", "service": "metrolens-api"}`) |
| `GET /ready` & `GET /health/ready` | Public | Checks PostgreSQL connectivity and ONNX model load state (`200` / `503`) |
| `POST /api/v1/auth/verify` | Bearer JWT | Verifies token, ensures citizen profile exists, returns user role |
| `GET /api/v1/public/stats` | Public | Real aggregate counts (`total`, `verified`, `resolved`) with zero PII |
| `GET /api/v1/public/area-health` | Public | Area-level approved issue health summary with explicit methodology & non-official disclaimer |
| `POST /api/v1/detection/potholes` | Bearer JWT | Validates uploaded image, runs ONNX inference, logs `detection_logs`, returns boxes |
| `POST /api/v1/reports` | Bearer JWT | Re-validates image, hydrates `detection_log_id`, uploads to private Storage, creates report |
| `GET /api/v1/reports/check-duplicates` | Bearer JWT | Radius search for nearby active/approved matching-category reports (no PII) |
| `GET /api/v1/reports/me` | Bearer JWT | Paginated user reports with status/type filters and summary counts |
| `GET /api/v1/reports/public` | Public (opt. Bearer) | Returns only `verified`, `in_progress`, and `resolved` hazards with no PII, priority, and verification counts |
| `GET /api/v1/reports/{report_id}` | Owner / Admin | Returns full report detail, signed Storage URLs (`300s`), priority, and lifecycle history |
| `GET /api/v1/reports/{report_id}/history` | Owner / Admin | Returns append-only status transition audit events |
| `POST` / `DELETE /api/v1/reports/{report_id}/verify` | Bearer JWT | Records or removes authenticated citizen confirmation on public approved hazards |
| `PATCH /api/v1/reports/{report_id}` | Owner (`submitted`/`pending`) | Updates description, area, coordinates, or user severity while awaiting review |
| `GET /api/v1/notifications` | Bearer JWT | Owner-scoped paginated in-app notifications (`unread_count`, `items`) |
| `PATCH /api/v1/notifications/{notification_id}/read` | Owner JWT | Marks an individual notification as read |
| `POST /api/v1/notifications/read-all` | Bearer JWT | Marks all unread notifications for the authenticated user as read |
| `GET /api/v1/admin/reports` | Admin | Searchable, filterable moderation queue (`status`, `issue_type`, `severity`, pagination) |
| `PATCH /api/v1/admin/reports/{report_id}/status` | Admin | Enforces valid state transitions, mandatory rejection reasons, `report_status_history`, and notifications |
| `POST /api/v1/admin/reports/{report_id}/resolution-evidence` | Admin | Uploads verified resolution evidence image to private Storage with notes & optional resolve transition |
| `GET /api/v1/admin/analytics` | Admin | Live SQL aggregations across `reports`, severity/area distributions, recent activity, and `detection_logs` |

---

## Security & Privacy

- **JWT & RBAC**: Tokens are verified against Supabase JWKS (`ES256`/`RS256`) or configured `HS256` secret, strictly requiring `exp`, `sub`, `aud="authenticated"`, and `iss`. Admin routes require `profiles.role = 'admin'`.
- **Database Grant & RLS Hardening**: Direct `INSERT`, `UPDATE`, and `DELETE` privileges are revoked from `anon` and `authenticated` on `profiles`, `reports`, and `detection_logs` (`anon` has zero `SELECT` access; `authenticated` has `SELECT` under owner/admin RLS). Trigger `trg_guard_profile_role_change` blocks client-side role escalation.
- **Server-Trusted AI Provenance**: `POST /api/v1/reports` never trusts client-submitted bounding boxes or confidence scores—it hydrates them directly from a user-owned, unused `detection_logs` record.
- **Image & Storage Hygiene**: Uploads are validated in memory (size cap, extension, magic bytes, pre-allocation dimensions, Pillow decode), re-encoded without EXIF metadata, and stored under random UUID keys in a private bucket (`public = false`).
- **Proxy-Safe Rate Limiting**: When `TRUST_PROXY_HEADERS=true`, `get_trusted_client_ip` reads the rightmost proxy-appended `X-Forwarded-For` entry (`-trusted_proxy_hops`), preventing rate-limit bypass via spoofed leftmost headers.

*Note: Supabase RLS/grant verification queries in `002_verify_security.sql` have been reviewed statically and await execution against a live Supabase instance.*

---

## Limitations & Roadmap

### Implemented (Current MVP)
- Citizen auth, AI pothole screening + bounding-box confirmation, manual non-AI reporting (`garbage`, `waterlogging`, `other`), GPS/Leaflet pin selection, private image storage, citizen report tracking/editing, public verified map, and admin moderation + SQL analytics.

### Known Limitations
- **512 MB / 0.1 CPU Free-Tier Constraints**: Render Free throttles CPU (`0.1 CPU`) and sleeps after 15 minutes of inactivity (~30–60s cold wake). Frontend issues a non-blocking `/health` warm-up ping and displays wake-up/retry guidance.
- **Model Scope**: Pothole-only AI detection; misses or low-confidence cases occur in poor lighting, glare, or puddles.
- **No Government Dispatch**: MetroLens does not automatically notify or integrate with municipal agencies.

### Post-MVP Roadmap
- Live Render Free & Vercel production deployment and `0.1 CPU` benchmarking
- Capture real UI screenshots for `docs/screenshots/`
- Multi-class road hazard models (`garbage`, `waterlogging`) evaluated with proper validation splits
- Automated CI workflow (GitHub Actions) for `pytest`, `tsc`, `eslint`, and container builds

---

## Testing

### Verified Local Checks (Run Against Current Codebase)
- **Backend Unit & API Suite** (`backend/.venv/Scripts/python.exe -m pytest -v tests/unit tests/api`):
  - **26 passed, 0 failed** (`6.43s`), covering image validation (magic bytes, oversized payload, pre-conversion oversized dimensions, `DecompressionBombError`), YOLOv8 letterbox/NMS/unscaling, heuristic severity, rule-based priority thresholds, JWT verification (`HS256`/`RS256`, wrong `iss`, expired, invalid signature, missing config), anti-spoofing proxy rate limiting, citizen/admin/public API flows, pre-`003` live schema compatibility, Priority 2 status history & resolution evidence validation, and Priority 3 duplicate checks, community verification, area health, and owner-scoped notifications. *(API integration tests use SQLite `:memory:` with mocked Storage/detector overrides.)*
- **Frontend Static & Build Checks**:
  - `npx tsc --noEmit` (TypeScript): **exit 0**
  - `npm run lint` (`eslint src`): **exit 0**
  - `npm run build` (`next build`): **exit 0** (`11/11` routes compiled)
  - `impeccable detect --json frontend/src`: **`[]` (zero findings)**
- **10-Image ONNX Smoke Check** (`python scripts/smoke_test_model.py`):
  - **4/5** potholes detected, **0/5** non-pothole false positives, `1,209–1,524 ms` local CPU (`intra_op_num_threads=1`).

### Applied & Pending Cloud Checks
- Docker image build (`backend/Dockerfile`) — `docker` CLI is not installed on the local development machine.
- Live Supabase SQL migrations `001_schema_and_rls.sql`, `003_priority1_categories_and_area.sql`, `004_priority2_lifecycle_and_evidence.sql`, and `005_priority3_intelligence_and_notifications.sql` are **applied and verified** (all 6 tables have RLS enabled and direct `anon`/`authenticated` writes revoked).
- Priority 1–3 changes are pushed to `main` for Vercel (`https://metrolens24.vercel.app`) and Render (`https://metrolens-7ova.onrender.com`) deployment; Render Free `0.1 CPU / 512 MB` production cold-start/runtime parity should be verified after deploy finishes.

---

## Deployment

**Deployment Status:** **Pending** — configuration files ([render.yaml](render.yaml), [backend/Dockerfile](backend/Dockerfile), `.env.example`) are ready, and no external cloud services have been provisioned yet.

- **Frontend (Vercel)**: Connect `frontend/`, set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_API_BASE_URL`.
- **Backend (Render Free Web Service)**: Deploy `backend/Dockerfile` via [render.yaml](render.yaml) (`--workers 1`, `INFERENCE_MAX_CONCURRENCY=1`, `TRUST_PROXY_HEADERS=true`, `CORS_ORIGINS` set to your Vercel origin). Verify `GET /ready` and live inference memory/latency before announcing production readiness.
- **Database & Storage (Supabase Free)**: Apply `backend/sql/001_schema_and_rls.sql` and verify with `002_verify_security.sql`.

---

## Contributing

1. Fork the repository and create a feature branch (`git checkout -b feat/your-change`).
2. Keep changes focused and preserve security boundaries (never expose privileged keys in `frontend/`).
3. Run backend tests (`pytest -v tests/unit tests/api`) and frontend checks (`npx tsc --noEmit && npm run lint && npm run build`) before opening a Pull Request.
4. Open an issue first for major architectural or model changes.

---

## License & Third-Party Notices

- **MetroLens Source Code**: Licensed under the **GNU Affero General Public License v3.0 (AGPL-3.0)** — see [LICENSE](LICENSE).
- **Third-Party Assets**: MetroLens's AGPL-3.0 license covers MetroLens's original source code only and does not claim to cover or relicense third-party models, datasets, libraries, or map tiles. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for full details, including the documented license discrepancy on `peterhdd/pothole-detection-yolov8` (`Apache-2.0` model card vs. embedded Ultralytics `AGPL-3.0` ONNX metadata) and `Ryukijano/Pothole-detection-Yolov8` (`openrail` vs. `CC BY 4.0`).

---

## Acknowledgements & Contact

- **Maintainer**: [@mahmudulhasantasin](https://github.com/mahmudulhasantasin) · Repository: [MetroLens](https://github.com/mahmudulhasantasin/MetroLens)
- **Acknowledgements**: [FastAPI](https://fastapi.tiangolo.com/), [Next.js](https://nextjs.org/), [ONNX Runtime](https://onnxruntime.ai/), [Supabase](https://supabase.com/), [Leaflet](https://leafletjs.com/), [OpenStreetMap](https://www.openstreetmap.org/) contributors, and the open-source contributors behind `peterhdd/pothole-detection-yolov8` and `Ryukijano/Pothole-detection-Yolov8`.
