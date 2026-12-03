# CivicEye AI — 48-Hour Implementation Roadmap

## 1. Execution Schedule

### Day 1 — Foundation, Auth, AI Pipeline & Core Flows

| Window | Phase | Deliverables & Exit Criteria |
| :--- | :--- | :--- |
| **Hour 0–2** | Validation, Docs & Plan Sign-off | Environment & Python 3.14 wheel validation, ONNX graph inspection (`vinothvikas1987/pothole-detection-yolov8`), hosting evaluation, 14 planning/validation docs, **user approval of finalized plan**. |
| **Hour 2–6** | App Scaffolding & Supabase | Initialize `backend/.venv` (FastAPI, Pydantic, SQLAlchemy, `/health`, `Dockerfile`), `frontend/` (Next.js App Router, Tailwind, shadcn/ui, layout shell), Supabase project + private `report-images` bucket. |
| **Hour 6–10** | Auth, DB Schema & RLS | Execute `backend/sql/001_schema_and_rls.sql` (`profiles`, `reports`, `detection_logs`, RLS policies), implement JWKS/JWT verification (`POST /api/v1/auth/verify`), build login/register UI. |
| **Hour 10–16** | ONNX AI Detection | Build `image_validator.py` + `detection.py` (YOLOv8s `best.onnx` singleton, letterbox `[1,3,640,640]`, class `3` filter, `cv2.dnn.NMSBoxes`, unscaling, `detection_logs`), `POST /api/v1/detection/potholes`, run 5 pothole + 5 non-pothole smoke test & measure real CPU latency. |
| **Hour 16–20** | Report Submission & Storage | Build private Storage upload + EXIF stripping + signed URLs, `POST /api/v1/reports` (hydrating `detection_log_id`), `GET /api/v1/reports/me`, `GET/PATCH /api/v1/reports/{id}`, citizen dashboard, submission UI with bbox overlay & GPS/Leaflet picker. |
| **Hour 20–24** | Public Map & Admin Core | Build `GET /api/v1/reports/public`, Leaflet/OSM public map with filters, `GET /api/v1/admin/reports`, `PATCH /api/v1/admin/reports/{id}/status`, admin moderation queue & evidence preview. |

### Day 2 — Analytics, Testing, Deployment & Submission

| Window | Phase | Deliverables & Exit Criteria |
| :--- | :--- | :--- |
| **Hour 24–29** | Analytics & Security Testing | Build `GET /api/v1/admin/analytics` & `GET /api/v1/public/stats`; run unit, API, auth/RBAC, RLS, and AI edge-case tests. |
| **Hour 29–34** | UI Polish & Responsiveness | Refine loading/empty/error states, backend wake-up handling, mobile layout for map & submission flow, accessibility/contrast checks, AI limitations disclosure banner. |
| **Hour 34–38** | Production Deployment | Deploy `backend/` (`Dockerfile` / Python Web Service, `--workers 1`, `0.0.0.0:$PORT`) to Render Free, deploy `frontend/` to Vercel, configure production CORS & env vars, measure actual deployed `/ready`, inference latency & memory. |
| **Hour 38–42** | Docs & Demo Prep | Update `README.md` with model attribution/license & measured 10-image smoke results, add screenshots, verify clean GitHub repo (zero `.env` or `.onnx` leaks if gitignored/fetched on build). |
| **Hour 42–45** | Demo Video & Submission Check | Record walkthrough demo video (citizen AI detection -> report -> admin verify -> public map), verify all submission links. |
| **Hour 45–48** | Final QA Buffer | Fix any regression found on live URLs and submit. |

## 2. Critical Path & Dependencies

1. **Plan Approval & Supabase Provisioning (Hour 2)** → Unlocks DB schema, RLS, Auth, and Storage setup.
2. **Auth (`POST /api/v1/auth/verify`) + Schema (`Hour 6–10`)** → Required before `detection_logs`, `reports`, and Storage mutations.
3. **ONNX Detection (`Hour 10–16`) + Report Submission (`Hour 16–20`)** → Core citizen flow required before Public Map, Admin Review, and End-to-End QA.
4. **Backend Container Deploy (`Hour 34–36`)** → Required before setting `NEXT_PUBLIC_API_BASE_URL` on Vercel and verifying live CORS + signed URLs.

*(Note: The Phase 1.0 AI model blocker is already resolved via verified public inspection of `vinothvikas1987/pothole-detection-yolov8`.)*

## 3. Definition of Done (MVP)

- All P0 requirements work end-to-end against live Supabase and deployed FastAPI/Next.js URLs.
- Real ONNX Runtime inference executes on uploaded photos without mocked predictions; 5 pothole + 5 non-pothole test results and CPU latency are documented honestly.
- Public map displays only `verified`/`resolved` reports with zero PII or private storage exposure.
- Non-admin users receive `403` on admin endpoints and Supabase RLS policies are verified.
- Automated tests (`pytest`, `tsc --noEmit`, `npm run build`) pass and zero secrets exist in Git history.
