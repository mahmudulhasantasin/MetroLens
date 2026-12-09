# Architecture Snapshot — MetroLens

- **Frontend (`frontend/`)**: Vercel-targeted Next.js App Router UI. Communicates with Supabase Auth (`anon` key) for login/session and FastAPI (`/api/v1/*`) via Bearer JWT for all detection, report, and admin flows. Leaflet + OpenStreetMap loaded client-side for public map and manual location picking.
- **Frontend design system**: "The Urban Record" — ink `#14140f` and press red `#c3111a` on paper `#eef0ec`, hairline rules instead of shadows, square geometry, editorial display type with Bangla metric overrides, monospace record labels, and provenance chips (`heuristic_bbox`, `rule-based`, `user provided`). Tokens live in `frontend/src/app/globals.css`; `DESIGN.md` (+ `.impeccable/design.json`) is the authority, and `PRODUCT.md` fixes the product truth.
- **Backend (`backend/`)**: Containerized FastAPI app (`backend/Dockerfile`).
  - `app/core/`: config, logging, error handlers, JWKS/JWT auth & RBAC, rate limiter.
  - `app/db/`: SQLAlchemy session & ORM models (`Profile`, `Report`, `DetectionLog`).
  - `app/services/`: `image_validator`, `detection` (ONNX singleton + NMS + box unscaling), `storage` (private bucket upload + signed URLs), `reports`, `admin` (state machine + SQL analytics).
  - `app/api/v1/`: `health`, `auth`, `detection`, `reports`, `admin`.
- **Database (`Supabase PostgreSQL`)**: `profiles`, `reports`, `detection_logs` with RLS enabled and explicit provenance columns (`location_source`, `user_confirmed_ai`, `severity_source`).
