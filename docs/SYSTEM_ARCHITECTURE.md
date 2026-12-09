# MetroLens — System Architecture

## 1. Architectural Pattern

MetroLens follows a **modular monolith** architecture split cleanly into two deployable applications backed by Supabase managed services:

1. **Frontend (`frontend/`)**: Next.js App Router (TypeScript, Tailwind CSS, shadcn-style local UI primitives, Leaflet/OpenStreetMap) deployed on **Vercel**. Responsible solely for presentation, Supabase client session handling, image preview/bounding-box overlay, and calling FastAPI over HTTPS. The visual system is **The Urban Record** (ink + press red on paper, rules instead of shadows), documented in `DESIGN.md` at the repo root with machine-readable tokens in `.impeccable/design.json` and tokens in `frontend/src/app/globals.css`.
2. **Backend (`backend/`)**: Python FastAPI application deployed as a single container service. Owns all business logic, JWT verification, image validation, ONNX Runtime inference, state-transition enforcement, storage uploads/signed URLs, and analytics queries.
3. **Data, Auth & Storage (`Supabase`)**: Managed PostgreSQL (with Row Level Security), Supabase Auth (JWT issuer), and private Supabase Storage (`report-images` bucket).

No microservices, separate inference workers, or message brokers are introduced for this MVP.

## 2. High-Level Architecture Diagram

```mermaid
flowchart LR
    Citizen["Citizen / Public Visitor (Browser)"]
    Admin["Admin Reviewer (Browser)"]

    subgraph Vercel["Vercel (Frontend)"]
        Next["Next.js App Router\n(TypeScript + Tailwind + shadcn/ui + Leaflet)"]
    end

    subgraph BackendHost["Render Web Service (FastAPI, 512 MB / 0.1 CPU / 1 Worker)"]
        API["FastAPI REST API (/api/v1)"]
        AuthDep["JWT & Role Guard\n(JWKS / Profile Check)"]
        ImgVal["In-Memory Image Validator\n(MIME, Magic Bytes, Size, Dims)"]
        DetSvc["AI Detection Service\n(Singleton + Concurrency=1)"]
        ONNX["ONNX Runtime\n(CPU, intra_op=1, mem_pattern=False)"]
        RepSvc["Report & Admin Service\n(State Machine + Signed URLs)"]
        Analytics["Analytics Service\n(SQL Aggregations)"]
    end

    subgraph Supabase["Supabase Platform"]
        SupaAuth["Supabase Auth"]
        PG["PostgreSQL + RLS\n(profiles, reports, detection_logs)"]
        Storage["Private Storage Bucket\n(report-images)"]
    end

    Citizen -->|"HTTPS UI"| Next
    Admin -->|"HTTPS UI"| Next
    Next -->|"Login / Session"| SupaAuth
    Next -->|"HTTPS REST + Bearer JWT"| API
    API --> AuthDep
    AuthDep -->|"JWKS Fetch / Verify"| SupaAuth
    AuthDep -->|"Role Lookup"| PG
    API --> ImgVal --> DetSvc --> ONNX
    DetSvc -->|"Write Inference Log"| PG
    API --> RepSvc
    RepSvc -->|"Upload / Sign Private Image"| Storage
    RepSvc -->|"Read / Write Reports"| PG
    API --> Analytics -->|"Aggregate Queries"| PG
```

## 3. Component Responsibilities

| Component | Responsibilities | Explicitly Excluded |
| :--- | :--- | :--- |
| **Next.js Frontend** | Routing, forms, Supabase Auth sign-in/up, Leaflet map rendering, canvas/SVG bounding-box overlay, typed API client. | Service-role keys, direct DB writes to privileged fields, model inference, bypassing FastAPI for mutations. |
| **FastAPI Core (`app/core/`)** | Environment config, structured logging, CORS middleware, rate limiting, JWT verification, exception handlers. | Ad-hoc unvalidated dict responses. |
| **Detection Module (`app/services/detection.py`)** | Thread-safe model singleton, preprocessing, ONNX Runtime execution with timeout/concurrency guard, decoding, NMS, coordinate unscaling. | Reloading `.onnx` per request, fabricating fallback boxes. |
| **Reports Module (`app/services/reports.py`)** | Report creation, ownership checks, pending-edit validation, Storage upload & short-lived signed URL generation, sanitized public projection. | Returning private `user_id` or raw `image_path` to public endpoints. |
| **Admin Module (`app/services/admin.py`)** | Status state-machine validation, admin note persistence, severity verification, SQL analytics aggregation. | Allowing `citizen` role access. |

## 4. Core Flows

### 4.1 Authentication Flow
1. Citizen signs up or logs in via Next.js using Supabase Auth (`NEXT_PUBLIC_SUPABASE_ANON_KEY`).
2. Supabase returns an access token (JWT) and refresh token stored in the browser session.
3. Frontend calls `POST /api/v1/auth/verify` with `Authorization: Bearer <access_token>`.
4. FastAPI validates the JWT signature, expiry, and `aud`/`iss` claims against Supabase JWKS (or configured JWT verification key), extracts `sub` (UUID), and ensures a `profiles` record exists with default `role = 'citizen'`.

### 4.2 AI Inference Flow
```mermaid
sequenceDiagram
    participant U as Citizen Browser
    participant FE as Next.js Client
    participant BE as FastAPI (/detection/potholes)
    participant ORT as ONNX Runtime Singleton
    participant DB as PostgreSQL (detection_logs)

    U->>FE: Select road photo
    FE->>FE: Client size/type pre-check + preview
    FE->>BE: POST /api/v1/detection/potholes (Bearer JWT + file)
    BE->>BE: Verify JWT + validate magic bytes, size, dims
    BE->>ORT: Acquire inference semaphore + preprocess (640x640)
    ORT-->>BE: Raw output tensor(s)
    BE->>BE: Decode + confidence filter + NMS + rescale boxes
    BE->>DB: Insert detection_logs row (detections, duration, model_version)
    BE-->>FE: JSON {detection_log_id, detections, inference_time_ms, heuristic_severity}
    FE-->>U: Render bounding boxes + Confirm / Reject buttons
```

### 4.3 Report Submission Flow
1. After reviewing AI detections (or selecting a manual issue type like `garbage` / `waterlogging`), the citizen captures GPS coordinates or clicks a location on the Leaflet map, enters a description, and clicks Submit.
2. Next.js sends `multipart/form-data` (image file, metadata, and `detection_log_id` if AI ran) to `POST /api/v1/reports`.
3. FastAPI re-validates the image (stripping EXIF metadata), verifies `detection_log_id` ownership (hydrating server-trusted `ai_detected`/`ai_confidence`/`bounding_boxes` rather than trusting client payloads), generates a UUID storage path (`reports/{user_id}/{uuid}.{ext}`), uploads the image to Supabase Storage (`report-images`, private), inserts a `reports` row with `status = 'pending'`, and links `detection_logs.report_id`.
4. If DB insert fails after Storage upload, FastAPI performs best-effort cleanup of the uploaded object.

### 4.4 Admin Workflow
1. Admin opens `/admin` in Next.js; FastAPI checks `profiles.role == 'admin'`.
2. Admin filters `pending` / `under_review` reports via `GET /api/v1/admin/reports`.
3. Selecting a report fetches `GET /api/v1/reports/{id}`, returning a short-lived signed Storage URL (e.g., 300s TTL) plus AI vs. user metadata.
4. Admin transitions status via `PATCH /api/v1/admin/reports/{id}/status` with optional `admin_notes` and `admin_verified` severity. Once `verified` or `resolved`, the report becomes visible on `GET /api/v1/reports/public`.
