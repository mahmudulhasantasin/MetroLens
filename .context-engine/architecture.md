# Architecture Snapshot — CivicEye AI

- **Frontend (`frontend/`)**: Vercel-targeted Next.js App Router UI. Communicates with Supabase Auth (`anon` key) for login/session and FastAPI (`/api/v1/*`) via Bearer JWT for all detection, report, and admin flows. Leaflet + OpenStreetMap loaded client-side for public map and manual location picking.
- **Backend (`backend/`)**: Containerized FastAPI app (`backend/Dockerfile`).
  - `app/core/`: config, logging, error handlers, JWKS/JWT auth & RBAC, rate limiter.
  - `app/db/`: SQLAlchemy session & ORM models (`Profile`, `Report`, `DetectionLog`).
  - `app/services/`: `image_validator`, `detection` (ONNX singleton + NMS + box unscaling), `storage` (private bucket upload + signed URLs), `reports`, `admin` (state machine + SQL analytics).
  - `app/api/v1/`: `health`, `auth`, `detection`, `reports`, `admin`.
- **Database (`Supabase PostgreSQL`)**: `profiles`, `reports`, `detection_logs` with RLS enabled and explicit provenance columns (`location_source`, `user_confirmed_ai`, `severity_source`).
