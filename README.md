<div align="center">

# METROLENS

### The Verified Civic Record for Dhaka

**AI-Assisted Urban Infrastructure & Road Hazard Reporting Platform**

MetroLens turns citizen photographs of road and civic hazards in Dhaka into a verified, public, map-based record with explicit data provenance, dual Citizen & Authority workflows, deterministic jurisdiction and department routing, and a strict moderator gate before anything becomes public.

[![License: AGPL v3](https://img.shields.io/badge/License-AGPLv3-blue.svg)](LICENSE)
[![Python](https://img.shields.io/badge/Python-3.12%2B-3776AB?logo=python&logoColor=white)](backend/requirements.txt)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115%2B-009688?logo=fastapi&logoColor=white)](backend/app/main.py)
[![Next.js](https://img.shields.io/badge/Next.js-16.5%20App%20Router-000000?logo=nextdotjs&logoColor=white)](frontend/package.json)
[![ONNX Runtime](https://img.shields.io/badge/ONNX%20Runtime-CPU-005CED)](backend/app/services/detection.py)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%7C%20Auth%20%7C%20Storage-3ECF8E?logo=supabase&logoColor=white)](backend/sql/001_schema_and_rls.sql)

**Repository:** [github.com/mahmudulhasantasin/MetroLens](https://github.com/mahmudulhasantasin/MetroLens) · **Bilingual UI:** English & বাংলা (`Noto Sans Bengali`)

</div>

---

## Table of Contents

- [Overview & Core Principles](#overview--core-principles)
- [Key Capabilities](#key-capabilities)
- [How It Works](#how-it-works)
- [System Architecture](#system-architecture)
- [AI & Detection Pipeline](#ai--detection-pipeline)
- [Jurisdiction & Department Routing](#jurisdiction--department-routing)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [API Reference](#api-reference)
- [Security & Privacy](#security--privacy)
- [Testing & Verification](#testing--verification)
- [Deployment](#deployment)
- [Contributing](#contributing)
- [License & Third-Party Notices](#license--third-party-notices)

---

## Overview & Core Principles

Urban commuters in Dhaka encounter potholes, waterlogging, waste piles, broken streetlights, damaged sidewalks, and obscured road signs daily. Raw citizen reports often fail to translate into action because of missing coordinates, inconsistent categorization, triage overhead, and privacy risks on public maps.

MetroLens addresses this with a **modular monolith** built around five strict guarantees:

1. **Verified-Only Public Map:** Public endpoints (`GET /api/v1/reports/public`, `/public/{id}`, `/public/stats`) expose only `verified`, `in_progress`, and `resolved` reports—with zero reporter PII and zero private storage paths.
2. **Explicit Data Provenance:** Every machine-derived or rule-derived value is labeled by source (`heuristic_bbox`, `rule_based`, `user_provided`, `ai_detected`, or `admin_verified`).
3. **Citizen Control Over AI:** Reporters can toggle between **Citizen selects** (manual category selection) and **AI auto-detect** (automatic multi-category screening on photo upload), and always confirm, reject, or override AI results.
4. **Dual Role Authentication:** Dedicated **Citizen** and **Authority** email/password sign-in flows backed by Supabase Auth + PostgreSQL RBAC (`profiles.role`).
5. **No Fake Claims or Integrations:** Department routing and priority scoring are deterministic and explicitly rule-based; no real municipal dispatch API is claimed.

---

## Key Capabilities

### Citizen Reporting & Tracking
- **Dual Category Selection Mode (`/report/new`):**
  - **Citizen selects:** Manual selection across 7 civic hazard categories (`pothole`, `waterlogging`, `garbage`, `broken_streetlight`, `damaged_sidewalk`, `road_sign_damage`, `other`).
  - **AI auto-detect:** Attaching or capturing a photo automatically runs server-side AI screening, selects the detected hazard category, draws bounding boxes (`BboxOverlay`), and suggests `heuristic_bbox` severity—with one-click manual override.
- **In-Memory Image Validation & Hygiene:** Client-side resize (`<= 1920px`) followed by server-side validation of extension, size (`<= 5 MB`), magic bytes (`JPEG`, `PNG`, `WEBP`), dimensions (`64..4096` px), and full EXIF metadata stripping in memory before private storage upload.
- **Location Pinning & Duplicate Detection:** Browser GPS capture or interactive Leaflet + OpenStreetMap pinning (`LocationPickerMap`), plus 150 m radius duplicate check (`GET /api/v1/reports/check-duplicates`) that warns without blocking.
- **Citizen Dashboard & History (`/dashboard`, `/reports`, `/reports/[id]`):** Summary counts, filterable report history, append-only status timeline, resolution evidence preview, community confirmations (`POST`/`DELETE /api/v1/reports/{id}/verify`), and in-app notifications (`/api/v1/notifications`).

### Public Civic Record
- **Public Hazard Map (`/map`):** Filterable Leaflet + OpenStreetMap view of `verified`, `in_progress`, and `resolved` reports, plus Area Health Overview (`/api/v1/public/area-health`) and explainable `rule_based` priority (`0–100`).
- **Bilingual & Theme-Ready UI:** Full English and বাংলা (`Noto Sans Bengali`) interface with persistent language switching and light/dark themes built on the *"The Urban Record"* design system (`DESIGN.md`).

### Authority Moderation & Analytics
- **Role-Protected Command Center (`/admin`):** Live SQL aggregations for status, category, severity, area distribution, daily counts, and AI inference telemetry.
- **Moderation Queue (`/admin/reports`):** Enforces valid state transitions (`submitted/pending → under_review → verified → in_progress → resolved`, plus `rejected` with mandatory reason and `reopen` paths), private resolution evidence uploads, and `300s` short-lived signed URLs.

---

## How It Works

```mermaid
sequenceDiagram
    actor Citizen
    participant Web as Next.js Frontend
    participant API as FastAPI Backend
    participant AI as Vision LLM / ONNX CPU
    participant Supa as Supabase (Auth / PG / Storage)
    actor Authority

    Citizen->>Web: Sign in (Citizen tab, Email + Password)
    Web->>API: POST /api/v1/auth/verify (Bearer JWT)
    API->>Supa: Verify JWKS & ensure citizen profile
    Citizen->>Web: Choose "Citizen selects" or "AI auto-detect" + attach photo
    Web->>API: POST /api/v1/detection/potholes
    API->>AI: Validate in memory + Gemini Vision (with YOLOv8s ONNX fallback)
    AI-->>API: Bounding boxes, suggested_issue_type & advisory summary
    API->>Supa: Log run in detection_logs (returns detection_log_id)
    API-->>Web: Detections + heuristic_severity
    Citizen->>Web: Confirm/Reject AI + pick GPS/Map pin + Submit
    Web->>API: POST /api/v1/reports (multipart + detection_log_id)
    API->>Supa: Strip EXIF, resolve DNCC/DSCC + department, store in private bucket
    Authority->>Web: Sign in (Authority tab) & open /admin/reports
    Authority->>API: PATCH /api/v1/admin/reports/{id}/status (verified / resolved)
    API->>Supa: Update status, append report_status_history & notify citizen
    Note over Web,API: Public visitors view verified/in_progress/resolved pins via GET /api/v1/reports/public
```

---

## System Architecture

MetroLens is structured as a **modular monolith** where FastAPI owns all business rules, image validation, AI inference, Storage mutations, and admin transitions:

```mermaid
flowchart LR
    Visitor["Public Visitor / Citizen / Authority (Browser)"]

    subgraph Frontend["Frontend (Next.js App Router)"]
        UI["TypeScript + Tailwind CSS UI\n& Client-Only Leaflet Maps"]
    end

    subgraph Backend["Backend (FastAPI, 1 Worker)"]
        Router["API v1 Routers\n(/auth, /detection, /reports, /admin, /notifications)"]
        Security["JWKS/JWT & RBAC Guard\n+ Proxy-Safe Rate Limiter"]
        Validator["In-Memory Image Validator\n(Magic Bytes, Dims, EXIF Strip)"]
        Detector["Vision LLM + ONNX Runtime Fallback\n(Concurrency=1, Mem-Hardened)"]
        Services["Reports, Jurisdiction, Departments,\nPriority, Storage & Admin Services"]
    end

    subgraph Supabase["Supabase Platform"]
        Auth["Supabase Auth (JWKS)"]
        DB["PostgreSQL + RLS\n(profiles, reports, detection_logs, history, verifications, notifications)"]
        Storage["Private Bucket\n(report-images)"]
    end

    Visitor -->|"HTTPS"| UI
    UI -->|"Email/Password Session"| Auth
    UI -->|"HTTPS REST + Bearer JWT"| Router
    Router --> Security
    Security -->|"JWKS"| Auth
    Router --> Validator --> Detector
    Detector -->|"Telemetry"| DB
    Router --> Services
    Services -->|"CRUD / Analytics"| DB
    Services -->|"Upload / 300s Signed URL"| Storage
```

---

## AI & Detection Pipeline

MetroLens supports configurable server-side hazard screening (`DETECTION_PROVIDER`):

1. **Primary Vision LLM (`llm_with_onnx_fallback`):**
   - Calls Google Gemini Vision API (`backend/app/services/vision_llm.py`) with structured JSON output across all 7 civic hazard categories (`pothole`, `waterlogging`, `garbage`, `broken_streetlight`, `damaged_sidewalk`, `road_sign_damage`, `other`).
   - Returns normalized 2D bounding boxes converted to pixel coordinates, confidence scores, `suggested_issue_type`, and a concise factual advisory summary.
2. **Local ONNX CPU Fallback (`yolov8s-pothole`):**
   - Preloaded ONNX Runtime (`CPUExecutionProvider`) singleton using [`peterhdd/pothole-detection-yolov8`](https://huggingface.co/peterhdd/pothole-detection-yolov8) (`best.onnx`), without importing `ultralytics` or `torch` at runtime.
   - Input `float32[1, 3, 640, 640]` (letterbox padded), output `float32[1, 5, 8400]`, filtered with `CONFIDENCE_THRESHOLD=0.40` and `NMS_IOU_THRESHOLD=0.45`.
3. **Heuristic Severity (`heuristic_bbox`):**
   - Computed server-side from bounding-box area coverage (`< 2%` = `low`, `2%–8%` = `medium`, `>= 8%` or `>= 4` boxes = `high`).
   - Explicitly labeled **`heuristic_bbox`**—not an engineering or depth prediction.

---

## Jurisdiction & Department Routing

Both jurisdiction resolution and department assignment are **deterministic and rule-based**:

- **Dhaka City Corporation Jurisdiction (`backend/app/services/jurisdiction.py`):** Resolves coordinates against official DNCC/DSCC polygons (`backend/app/data/dhaka_city_corporations.json`) into `dncc` (Dhaka North), `dscc` (Dhaka South), or `outside_dhaka`.
- **Department Proposal (`backend/app/services/departments.py`):** Deterministically maps `issue_type` (`source="rule_based"`) to proposed municipal departments:
  - `pothole`, `damaged_sidewalk` → `roads_infrastructure` (Roads & Infrastructure / সড়ক ও অবকাঠামো)
  - `waterlogging` → `drainage_waterlogging` (Drainage & Waterlogging / পানি নিষ্কাশন)
  - `garbage` → `waste_management` (Waste Management / বর্জ্য ব্যবস্থাপনা)
  - `broken_streetlight` → `street_lighting` (Street Lighting / সড়কবাতি)
  - `road_sign_damage` → `traffic_signage` (Traffic & Signage / ট্রাফিক ও চিহ্ন)
  - `other` → `general` (General / সাধারণ)

---

## Technology Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | Next.js (`16.5`, App Router), React (`19.3`), TypeScript (`5.8`) | Routing, SSR/static pages, strict typed UI |
| | Tailwind CSS (`4.1`) & `lucide-react` | Styling, design tokens, icons |
| | Leaflet (`1.9`) & OpenStreetMap | Public hazard map and coordinate picker |
| | `@supabase/supabase-js` | Email/password session management |
| **Backend** | Python (`3.12+`) & FastAPI | Versioned REST API (`/api/v1`) and OpenAPI docs |
| | SQLAlchemy (`2.x`), Pydantic v2, `psycopg` | ORM models, schema validation, PostgreSQL queries |
| | PyJWT (`[crypto]`) & `slowapi` | JWKS (`ES256`/`RS256`) / `HS256` JWT auth & rate limiting |
| | `httpx`, ONNX Runtime, Pillow, OpenCV (`headless`), NumPy | Vision LLM client, ONNX inference, EXIF-stripped validation |
| **Platform** | Supabase (PostgreSQL + RLS, Auth, Private Storage) | Persistence, auth, private bucket (`report-images`) |
| | Render & Vercel | Dockerized backend (`render.yaml`) & frontend hosting |

---

## Project Structure

```text
MetroLens/
├── AGENTS.md                         # Project working rules & architecture boundaries
├── DESIGN.md                         # "The Urban Record" design system specification
├── PRODUCT.md                        # Product context, positioning & constraints
├── LICENSE                           # GNU AGPL-3.0 license
├── THIRD_PARTY_NOTICES.md            # Third-party model, dataset & OSM notices
├── render.yaml                       # Render Free Docker Web Service blueprint
├── backend/
│   ├── .env.example                  # Backend environment variable template
│   ├── Dockerfile                    # Single-worker FastAPI + ONNX container
│   ├── requirements.txt              # Python runtime & test dependencies
│   ├── app/
│   │   ├── main.py                   # FastAPI entrypoint, CORS, lifespan preload
│   │   ├── core/                     # Config, logging, errors, JWKS security, rate limit
│   │   ├── db/                       # SQLAlchemy engine & ORM models
│   │   ├── schemas/                  # Pydantic v2 DTOs
│   │   ├── services/                 # Detection, Vision LLM, validation, storage, reports, admin
│   │   └── api/v1/                   # Health, auth, detection, reports, admin, notifications, contributions
│   ├── scripts/
│   │   ├── download_model.py         # Downloads YOLOv8s ONNX pothole model
│   │   ├── seed_demo_reports.py      # Seeds/cleans [DEMO] reports & demo identities
│   │   └── smoke_test_model.py       # 10-image local ONNX CPU smoke check
│   ├── sql/                          # Migrations 001–006 & security verification queries
│   └── tests/                        # Unit & API integration tests (67 tests)
├── frontend/
│   ├── .env.example                  # Frontend public environment variable template
│   ├── package.json                  # Next.js, React, Leaflet, ESLint scripts
│   └── src/
│       ├── app/                      # /, /login, /register, /dashboard, /map, /report/new, /reports, /admin
│       ├── components/               # AuthProvider, Navbar, BboxOverlay, LeafletMap, StatusBadges, ui/
│       └── lib/                      # api-client.ts, constants.ts, i18n/translations.ts, supabase.ts, types.ts
└── docs/                             # Architecture, DB, API, security & deployment docs
```

---

## Getting Started

### Prerequisites
- **Python** `3.12+`
- **Node.js** `20+` & **npm**
- A **Supabase** project

### 1. Clone the Repository
```bash
git clone https://github.com/mahmudulhasantasin/MetroLens.git
cd MetroLens
```

### 2. Configure Supabase Database & Storage
Run the SQL migrations in order inside your Supabase **SQL Editor**:
1. `backend/sql/001_schema_and_rls.sql`
2. `backend/sql/003_priority1_categories_and_area.sql`
3. `backend/sql/004_priority2_lifecycle_and_evidence.sql`
4. `backend/sql/005_priority3_intelligence_and_notifications.sql`
5. `backend/sql/006_audit_hardening.sql`
6. Run `backend/sql/002_verify_security.sql` to verify RLS policies, revoked write grants, and the private `report-images` bucket.

### 3. Backend Setup (FastAPI + ONNX)
```bash
cd backend
python -m venv .venv
# Linux/macOS: source .venv/bin/activate
# Windows PowerShell: .\.venv\Scripts\Activate.ps1

pip install -r requirements.txt
python scripts/download_model.py
```
Copy `backend/.env.example` to `backend/.env`, fill in your Supabase and optional Gemini API credentials, and start the server:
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

### 5. Optional: Seed Demo Data & Test Credentials
```bash
cd backend
python scripts/seed_demo_reports.py --confirm
```
This seeds 30 `[DEMO]`-labeled records across DNCC and DSCC (for heatmap/map/analytics testing) and provisions the two test accounts below:

| Role | Email | Password | Login Tab |
| :--- | :--- | :--- | :--- |
| **Citizen** | `demo.citizen@metrolens.app` | `Citizen#171145da` | `Citizen` (`/dashboard`, `/report/new`) |
| **Authority (Admin)** | `demo.admin@metrolens.app` | `Authority#c6a7cdc2` | `Authority` (`/admin`, `/admin/reports`) |

To enable one-click demo login buttons on `/login`, set `NEXT_PUBLIC_DEMO_*` in `frontend/.env.local`.

---

## Environment Variables

> Never commit `.env` or `.env.local` files. Never expose `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, or `SUPABASE_JWT_SECRET` in `frontend/` or `NEXT_PUBLIC_*` variables.

### Backend (`backend/.env.example`)
| Variable | Visibility | Purpose |
| :--- | :--- | :--- |
| `DATABASE_URL` | **Server Secret** | Supabase PostgreSQL connection string |
| `SUPABASE_URL` | Server Config | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server Secret** | Private Storage uploads & 300s signed URLs |
| `SUPABASE_JWKS_URL` / `SUPABASE_JWT_SECRET` / `SUPABASE_JWT_ALGORITHM` | Server Config / Secret | JWT verification (`ES256` JWKS default or `HS256`) |
| `SUPABASE_STORAGE_BUCKET` | Server Config | Private bucket name (`report-images`) |
| `CORS_ORIGINS` | Server Config | Comma-separated allowed frontend origins |
| `TRUST_PROXY_HEADERS` / `TRUSTED_PROXY_HOPS` | Server Config | Proxy-safe IP extraction for rate limiting |
| `DETECTION_PROVIDER` / `GEMINI_API_KEY` / `GEMINI_MODEL` | Server Config / Secret | Vision LLM (`llm_with_onnx_fallback`) settings |
| `MODEL_PATH` / `MODEL_NAME` / `MODEL_VERSION` | Server Config | Local YOLOv8s ONNX model path & metadata |
| `CONFIDENCE_THRESHOLD` / `NMS_IOU_THRESHOLD` / `MAX_UPLOAD_SIZE_MB` | Server Config | `0.40`, `0.45`, `5` |

### Frontend (`frontend/.env.example`)
| Variable | Visibility | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public Browser | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public Browser | Supabase anonymous key |
| `NEXT_PUBLIC_API_BASE_URL` | Public Browser | FastAPI backend base URL |
| `NEXT_PUBLIC_DEMO_EMAIL` / `NEXT_PUBLIC_DEMO_PASSWORD` | Public Browser (Optional) | Optional Citizen demo quick-login |
| `NEXT_PUBLIC_DEMO_ADMIN_EMAIL` / `NEXT_PUBLIC_DEMO_ADMIN_PASSWORD` | Public Browser (Optional) | Optional Authority demo quick-login |

---

## API Reference

Interactive Swagger UI (`/docs`) and OpenAPI (`/openapi.json`) are exposed by FastAPI.

| Method & Path | Auth | Purpose |
| :--- | :--- | :--- |
| `GET /health`, `GET /ready`, `GET /health/ready` | Public | Liveness & DB/model readiness probes |
| `GET /api/v1/public/config` | Public | Public runtime capability flags (`ai_screening_enabled`) |
| `POST /api/v1/auth/verify` | Bearer JWT | Verifies token, ensures profile exists, returns role |
| `GET /api/v1/public/stats` | Public | Aggregate counts (`total`, `verified`, `resolved`) with zero PII |
| `GET /api/v1/public/area-health` | Public | Non-official area-level approved hazard summary |
| `GET /api/v1/reports/public` | Public (opt. Bearer) | Returns `verified`, `in_progress`, and `resolved` reports only |
| `POST /api/v1/detection/potholes` | Bearer JWT | Validates image, runs AI screening, logs `detection_logs` |
| `POST /api/v1/reports` | Bearer JWT | Re-validates image, resolves jurisdiction/department, stores report |
| `GET /api/v1/reports/check-duplicates` | Bearer JWT | 150 m radius duplicate check (no PII) |
| `GET /api/v1/reports/me` | Bearer JWT | Paginated citizen report history |
| `GET /api/v1/reports/{id}`, `PATCH /api/v1/reports/{id}` | Owner / Admin | Report detail, signed URLs, history, and pre-review edits |
| `POST` / `DELETE /api/v1/reports/{id}/verify` | Bearer JWT | Citizen community confirmation on approved hazards |
| `GET /api/v1/contributions/me` | Bearer JWT | Citizen contribution points and rules |
| `GET /api/v1/notifications`, `PATCH .../read`, `POST .../read-all` | Bearer JWT | Owner-scoped in-app notifications |
| `GET /api/v1/admin/reports` | Admin | Searchable, filterable moderation queue |
| `PATCH /api/v1/admin/reports/{id}/status` | Admin | State transitions, notes, rejection reasons, history |
| `POST /api/v1/admin/reports/{id}/resolution-evidence` | Admin | Private resolution proof upload & optional resolve |
| `GET /api/v1/admin/analytics` | Admin | Live SQL aggregations and AI telemetry |

---

## Security & Privacy

- **JWT & RBAC:** Verifies Supabase JWKS (`ES256`/`RS256`) or configured `HS256` secret (`exp`, `sub`, `aud="authenticated"`, `iss`). Admin endpoints enforce `profiles.role = 'admin'`.
- **Database Hardening:** Direct `INSERT`, `UPDATE`, and `DELETE` are revoked from `anon` and `authenticated` on core tables; `trg_guard_profile_role_change` prevents client-side role escalation.
- **Server-Trusted AI Provenance:** `POST /api/v1/reports` hydrates detections directly from user-owned `detection_logs` records rather than trusting client-submitted bounding boxes.
- **Image & Storage Hygiene:** Images are validated in memory, re-encoded without EXIF metadata, and stored in a private bucket (`public = false`) accessed only via short-lived (`300s`) signed URLs.

---

## Testing & Verification

Verified against the current codebase:

- **Backend Test Suite (`backend/.venv/Scripts/python.exe -m pytest -q`):** **67 passed** (unit + API flow tests covering image validation, YOLOv8 geometry, heuristic severity, jurisdiction & priority rules, contributions, JWT/rate-limiting, and citizen/admin/public API flows).
- **Frontend TypeScript (`npx tsc --noEmit`):** **0 errors**.
- **Frontend ESLint (`npm run lint`):** **0 errors, 0 warnings**.
- **Frontend Production Build (`npm run build`):** **exit 0** (`12/12` routes compiled).

---

## Deployment

- **Frontend (Vercel):** Deploy `frontend/` with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_API_BASE_URL`.
- **Backend (Render Free Web Service):** Deploy `backend/Dockerfile` via [render.yaml](render.yaml) (`--workers 1`, `INFERENCE_MAX_CONCURRENCY=1`, `TRUST_PROXY_HEADERS=true`, `CORS_ORIGINS` set to your Vercel origin).
- **Database & Storage (Supabase):** Apply `backend/sql/001` through `006` and verify with `002_verify_security.sql`.

---

## Contributing

1. Fork the repository and create a feature branch (`git checkout -b feat/your-change`).
2. Keep changes focused and preserve security boundaries (never expose server secrets in `frontend/`).
3. Run `pytest` in `backend/` and `npx tsc --noEmit && npm run lint && npm run build` in `frontend/` before opening a PR.

---

## License & Third-Party Notices

- **MetroLens Source Code:** Licensed under the **GNU Affero General Public License v3.0 (AGPL-3.0)** — see [LICENSE](LICENSE).
- **Third-Party Assets:** See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for model, dataset, and OpenStreetMap attribution notices.
