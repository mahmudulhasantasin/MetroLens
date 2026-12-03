# CivicEye AI — Testing Strategy

## 1. Testing Layers

### 1.1 Unit Tests (`backend/tests/unit/`)
- **Image Validation**: Valid JPEG/PNG/WebP passes; oversized files (>5 MB), fake extensions (`.jpg` with text payload), corrupt bytes, and oversized dimensions fail cleanly.
- **AI Preprocessing & Postprocessing**:
  - Letterbox aspect-ratio math and coordinate unscaling preserve exact pixel alignment.
  - NMS removes overlapping duplicate boxes while retaining distinct potholes.
  - Heuristic severity classifier maps bounding-box area ratios deterministically.
- **Status State Machine**: Valid transitions succeed; invalid transitions (e.g., `citizen` setting `verified`, or `resolved` -> `pending` directly) raise `ConflictError`.

### 1.2 API & Authorization Tests (`backend/tests/api/`)
- Use FastAPI `TestClient` / `httpx.AsyncClient` with mocked/test JWT dependencies and isolated test DB/mocks:
  - Missing/invalid/expired JWT returns `401`.
  - Citizen accessing `/api/v1/admin/*` returns `403`.
  - Citizen reading/editing another citizen's report returns `403`.
  - Citizen editing own report after status != `pending` returns `409`.
  - `GET /api/v1/reports/public` never returns `pending`, `under_review`, or `rejected` reports, and response JSON contains no `user_id`, `image_path`, or `admin_notes`.

### 1.3 AI Inference Verification (`backend/tests/ai/`)
- Load the actual `.onnx` model on CPU via ONNX Runtime and run inference on:
  - **At least 5 real pothole images** (various angles, lighting, road surfaces).
  - **At least 5 non-pothole images** (clean asphalt, sidewalks, vehicles, trees, garbage).
- Record in `docs/TESTING_RESULTS.md` (during implementation):
  - Inference success/failure status.
  - Detection counts and confidence scores.
  - False positives on non-pothole images.
  - Measured CPU inference latency (`ms`).
- Explicitly note that 10 images represent a functional smoke validation, not a statistical accuracy benchmark.

### 1.4 Database & RLS Verification
- Verify via Supabase SQL tests / separate `anon` and `authenticated` JWT clients:
  - `anon` role cannot `SELECT` raw `public.reports` rows or download from `report-images`.
  - `citizen` cannot `UPDATE profiles SET role = 'admin'`.
  - `citizen` cannot `UPDATE reports SET status = 'verified'`.

### 1.5 Frontend Checks
- `npm run lint` and `npx tsc --noEmit` (zero TypeScript/ESLint errors).
- `npm run build` succeeds cleanly.
- Component/visual check on mobile (`375px`) and desktop (`1280px`) viewports.

## 2. Manual QA Checklist (Pre-Submission)

- [ ] Register a new citizen account and verify session persists across refresh.
- [ ] Upload a real pothole image -> verify loading state, bounding box overlay alignment, and confidence display.
- [ ] Reject detection vs. confirm detection -> verify `user_confirmed_ai` saved accurately.
- [ ] Submit a `garbage` report -> verify `ai_detected = false` and no AI claim shown.
- [ ] Attempt GPS location and manual Leaflet pin drop.
- [ ] Verify new `pending` report appears in Citizen "My Reports" but **NOT** on `/map`.
- [ ] Sign in as Admin -> review report -> view signed image -> transition to `verified` -> verify it now appears on `/map` without PII.
- [ ] Verify `/admin` analytics numbers match actual database row counts.
- [ ] Test live Vercel URL + live FastAPI URL in incognito browser.
