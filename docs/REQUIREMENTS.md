# CivicEye AI — Requirements Specification

## 1. Functional Requirements

### 1.1 Authentication & User Management
- **FR-01**: Users can register and sign in using email and password via Supabase Auth.
- **FR-02**: Authenticated sessions attach a Supabase-issued JWT (`Authorization: Bearer <token>`) to protected FastAPI requests.
- **FR-03**: `POST /api/v1/auth/verify` verifies the JWT, ensures a corresponding `profiles` row exists (default role `citizen`), and returns the authenticated user profile.
- **FR-04**: Admin privileges are enforced server-side via `profiles.role = 'admin'` and cannot be self-assigned from the client.

### 1.2 AI Pothole Detection
- **FR-05**: Authenticated citizens can upload a road image (JPEG, PNG, or WebP within configured size/dimension limits) to `POST /api/v1/detection/potholes`.
- **FR-06**: FastAPI validates MIME type, file magic bytes, file size, and decoded image dimensions before running inference.
- **FR-07**: The backend executes real ONNX Runtime inference using a preloaded model singleton and returns bounding boxes in original image coordinates, confidence scores, model metadata, and inference duration in milliseconds.
- **FR-08**: The frontend renders returned bounding boxes over the uploaded image preview and allows the citizen to **confirm** or **reject** the AI detection.
- **FR-09**: Detection runs are logged in `detection_logs` without storing raw image bytes or sensitive personal data.
- **FR-10**: Manually reported issue types (`garbage`, `waterlogging`, `other`) must never be presented as AI-detected classes.

### 1.3 Hazard Report Submission & Tracking
- **FR-11**: Citizens can attach coordinates via browser Geolocation API (GPS) or manual selection on a Leaflet map.
- **FR-12**: Citizens submit a complete report (`POST /api/v1/reports`) containing the image file, `issue_type`, `description`, `latitude`, `longitude`, `location_source`, AI detection metadata (`ai_detected`, `user_confirmed_ai`, `ai_confidence`, `bounding_boxes`), and `severity` (labeled with `severity_source`).
- **FR-13**: FastAPI stores the image in a private Supabase Storage bucket using a secure UUID-based path and creates a `pending` report in PostgreSQL.
- **FR-14**: Citizens can view their dashboard summary counts and paginated report list (`GET /api/v1/reports/me`), and view single-report details (`GET /api/v1/reports/{report_id}`).
- **FR-15**: Citizens can edit non-privileged fields (`description`, `latitude`, `longitude`, `severity`) on their own `pending` reports (`PATCH /api/v1/reports/{report_id}`), but cannot alter `status`, `admin_notes`, or AI metadata.

### 1.4 Public Hazard Map
- **FR-16**: Public visitors can view an interactive Leaflet + OpenStreetMap hazard map (`GET /api/v1/reports/public`) without logging in.
- **FR-17**: Only `verified` and `resolved` reports appear on the public map, filtered by `issue_type` and `status`.
- **FR-18**: Public map responses exclude `user_id`, `admin_notes`, and private `image_path` references.

### 1.5 Admin Review & Analytics
- **FR-19**: Admins can list, search, and filter all reports (`GET /api/v1/admin/reports`).
- **FR-20**: Admins can view full report details including a short-lived signed image URL and AI vs. user metadata.
- **FR-21**: Admins can update report status (`pending`, `under_review`, `verified`, `resolved`, `rejected`), record `admin_notes`, and optionally set an `admin_verified` severity (`PATCH /api/v1/admin/reports/{report_id}/status`).
- **FR-22**: Admins can view real-time analytics (`GET /api/v1/admin/analytics`) computed directly from stored database records.

## 2. Non-Functional Requirements

- **NFR-01 (Latency)**: CPU pothole inference on a 640×640 input should target < 2,000 ms per image on the chosen production host (to be benchmarked once model artifact is verified); standard CRUD endpoints should respond in < 500 ms.
- **NFR-02 (Reliability)**: Model loading occurs once per worker process with `/health` and `/health/ready` endpoints reflecting actual readiness.
- **NFR-03 (Security)**: Zero service-role keys in frontend code or public env vars; Supabase RLS enabled on all tables; strict CORS allowlist; inference timeouts and upload size limits enforced.
- **NFR-04 (Usability & Responsiveness)**: Mobile- and desktop-responsive UI with explicit loading, empty, error, and success states, plus accessible contrast and OpenStreetMap attribution.
- **NFR-05 (Transparency)**: UI and docs clearly distinguish AI-detected, user-provided, and admin-verified data, and disclose AI model limitations and heuristic severity rules.

## 3. User Stories & Acceptance Criteria

1. **Citizen Hazard Report**: *As a commuter, I want to upload a photo of a pothole, see where the AI detects it, confirm the result, pin the location, and submit it so it can be reviewed.*
   - **AC**: Uploading a valid image invokes `/api/v1/detection/potholes`, renders bounding boxes accurately scaled to the displayed image, requires explicit confirmation/rejection if potholes are detected, validates lat/lng bounds, and creates a `pending` report with a persisted Storage image.
2. **Public Safety Check**: *As a resident, I want to check verified road hazards in my neighborhood on a map without creating an account.*
   - **AC**: `/map` loads OpenStreetMap tiles with attribution, displays markers only for `verified` and `resolved` reports, supports type/status filters, and reveals no reporter PII.
3. **Admin Triage**: *As a civic admin, I want to inspect pending reports, check whether AI detected a pothole, verify the photo, and publish or reject the report.*
   - **AC**: Non-admin users receive `403 Forbidden` on `/api/v1/admin/*`; admins can transition `pending` → `verified`, immediately making the report visible on the public map.

## 4. Constraints & Risks

- **48-Hour Solo Timeline**: Forces strict adherence to P0/P1 scope and modular monolith design.
- **Model Access Blocker**: Primary model candidate `AMD-PAVS-AI/pothole-detection` currently returns `HTTP 401 Unauthorized` without credentials; resolved via user access token/artifact or approved public fallback before AI implementation begins.
- **Free-Tier Hosting Limits**: RAM (512 MB tiers risk OOM with ONNX Runtime + image decoding) and sleep behavior require careful host selection and benchmarking.
- **Local Tooling**: Docker and `uvx`/Serena MCP are not currently installed on the development workstation; local verification uses Python 3.14 + Node 24 directly, while `backend/Dockerfile` enables portable container builds.
