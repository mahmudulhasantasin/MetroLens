# MetroLens — Security and Privacy Architecture

## 1. Authentication & JWT Verification

- **Identity Provider**: Supabase Auth manages user registration, password hashing, email verification (if enabled), and JWT issuance.
- **No Duplicate Password Store**: FastAPI never stores or verifies raw passwords.
- **Asymmetric + Legacy JWT Support**:
  - Modern Supabase projects sign access tokens asymmetrically (ES256 / RS256) and publish public keys at `{SUPABASE_URL}/auth/v1/.well-known/jwks.json`.
  - FastAPI verifies tokens using PyJWT + `PyJWKClient` (cached JWKS) by default, validating `exp`, `iss` (`{SUPABASE_URL}/auth/v1`), and `aud` (`authenticated`).
  - Only if the Supabase project explicitly uses legacy HS256 signing is `SUPABASE_JWT_SECRET` used (`SUPABASE_JWT_ALGORITHM=HS256`).

## 2. Authorization & Role-Based Access Control (RBAC)

- **Roles**: `citizen` (default) and `admin`, stored in `public.profiles.role`.
- **Zero Client Self-Elevation**:
  - Public registration always provisions `role = 'citizen'` via database trigger/verified upsert.
  - Neither `/api/v1/auth/verify` nor `PATCH /api/v1/reports/{id}` accepts a `role` field.
  - Admin accounts are promoted exclusively via a trusted SQL statement or admin CLI script run with direct DB/service credentials.
- **Endpoint Enforcement**:
  - Public: `GET /health`, `GET /health/ready`, `GET /api/v1/reports/public`, `GET /api/v1/reports/public/{id}`, `GET /api/v1/public/stats`, `GET /api/v1/public/area-health`.
  - Authenticated (`citizen` or `admin`): `POST /api/v1/auth/verify`, `POST /api/v1/detection/potholes`, `POST /api/v1/reports`, `GET /api/v1/reports/me`, `GET/PATCH /api/v1/reports/{id}` (owner check enforced in SQL/service).
  - Admin Only: `GET /api/v1/admin/reports`, `PATCH /api/v1/admin/reports/{id}/status`, `GET /api/v1/admin/analytics`.

## 3. Supabase Row Level Security (RLS)

- RLS enabled on `profiles`, `reports`, and `detection_logs`.
- Even if a user holds the public `NEXT_PUBLIC_SUPABASE_ANON_KEY`, direct PostgREST queries cannot:
  - Read other users' private reports or `admin_notes`.
  - Modify `reports.status` or `profiles.role`.
  - Read `detection_logs` belonging to other users.
- Public map data is served strictly through FastAPI `GET /api/v1/reports/public` and `GET /api/v1/reports/public/{id}` (filtering `status IN ('verified', 'in_progress', 'resolved')`, scrubbing email/phone PII from public descriptions, and returning a sanitized DTO without `user_id` or `image_path`).

## 4. Image Upload & Storage Security

- **File Validation Pipeline** (before inference or Storage upload):
  1. Enforce `Content-Length` / streaming byte cap (`MAX_UPLOAD_SIZE_MB`, default `5 MB`).
  2. Check extension allowlist (`.jpg`, `.jpeg`, `.png`, `.webp`) and MIME header.
  3. Sniff file magic bytes and decode via Pillow (`Image.verify()` / `Image.open()`), rejecting polyglots, corrupt payloads, and decompression bombs (`Image.MAX_IMAGE_PIXELS` bounded, explicit max `4096 x 4096`).
  4. Re-encode or strip EXIF metadata before storing to eliminate embedded GPS/device serial metadata.
- **Secure Naming & Private Bucket**:
  - Files are stored in private bucket `report-images` under `reports/{user_id}/{uuid4}.{ext}`—never trusting client filenames.
  - Short-lived signed URLs (`1800s` TTL) are generated server-side only for the report owner or an admin.

## 5. Secrets Management & Environment Boundaries

- **Frontend (`NEXT_PUBLIC_*` only)**:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `NEXT_PUBLIC_API_BASE_URL`
  - **NEVER** include `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, or `SUPABASE_JWT_SECRET` in `frontend/`.
- **Backend**: Secrets loaded exclusively from environment variables (`pydantic-settings`), excluded from Git via `.gitignore`, and never logged.

## 6. Network & Abuse Protections

- **CORS**: Explicit origin allowlist (`CORS_ORIGINS`) matching `http://localhost:3000` in dev and the exact Vercel production domain in prod (`allow_credentials=False` since Bearer headers are used, or strict origin matching).
- **Rate Limiting**: In-memory per-IP / per-user token-bucket rate limiter (e.g., `slowapi`) on `POST /api/v1/detection/potholes` (e.g., 10 req/min/user) and `POST /api/v1/reports` (e.g., 10 req/min/user) to protect CPU inference capacity.
- **Error Hygiene**: Production error responses return structured error codes without raw Python stack traces or SQL strings.
