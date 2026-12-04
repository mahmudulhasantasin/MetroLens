# MetroLens Implementation Status

## Feature Matrix

| Module / Capability | Status | Verification Scope |
| :--- | :--- | :--- |
| Design System, Reusable UI Primitives & Light/Dark Theme | Implemented & Verified | Next.js build (`11/11`), TypeScript, ESLint, Impeccable CLI (`[]`), Browser desktop/mobile |
| 7 Issue Categories (AI Strictly Pothole-Only) | Implemented & Verified | API integration test (`pytest`), frontend TypeScript & build |
| ONNX YOLOv8s Pothole Screening & Heuristic Severity | Implemented & Verified | Unit tests (`8`), 10-image ONNX smoke check (`4/5` TP, `0/5` FP), live `/ready` ONNX load |
| Report Preview, Tracking ID (`ML-XXXXXXXX`) & Citizen Timeline | Implemented & Verified | Next.js build, API integration tests (`pytest`) |
| Citizen Dashboard & Opt-In Nearby Public Issues | Implemented & Verified | Real SQLite/SQL aggregates in API tests; frontend TypeScript/build |
| Public Map (`Map`/`List` Toggle, Filters, Detail Panel) | Implemented & Verified | API privacy assertions + live browser desktop (`1280x800`) & mobile (`390x844`) |
| Admin Command Center (`/admin` KPIs, Area/Severity/Category Charts) | Implemented & Verified | SQL analytics assertions (`pytest`), frontend build & ESLint |
| Report Lifecycle (`submitted -> under_review -> verified -> in_progress -> resolved` + Rejection) | Implemented & Verified | API transition validation & rejection reason tests (`pytest`) |
| Append-Only `report_status_history` Audit Trail | Implemented & Verified | Migration `004` SQL drafted; SQLite integration test (`GET /reports/{id}/history`) |
| Private Resolution Evidence Upload & Signed URLs | Implemented & Verified | Migration `004` SQL drafted; magic-byte rejection + private signed URL test (`pytest`) |
| Batched Signed URLs (`create_signed_urls`) & `SafeExceptionMiddleware` | Implemented & Verified | Integration tests asserting `batch_calls == 1` & safe `500` CORS error envelope |
| Duplicate Hazard Warning (`GET /reports/check-duplicates`) | Implemented & Verified | Radius matching & zero-PII integration test (`pytest`) |
| Community Confirmations (`POST`/`DELETE /reports/{id}/verify`) | Implemented & Verified | Vote creation, duplicate `409 ALREADY_VERIFIED`, removal & pending block (`pytest`) |
| Deterministic Rule-Based Priority (`source="rule_based"`) | Implemented & Verified | Unit tests (`2`) + API payload checks (`pytest`) |
| Public Area Health Overview (`GET /public/area-health`) | Implemented & Verified | API aggregation test (`pytest`), live `HTTP 200` endpoint + `/map` card rendering |
| Owner-Scoped In-App Notifications (`GET`, `PATCH /read`, `POST /read-all`) | Implemented & Verified | Transition triggers, `401` unauth guard, `403` cross-user guard, read-all (`pytest`) |
| Bangla / English UI Switcher (`EN` / `বাংলা`) & Notification Bell | Implemented & Verified | Live browser desktop toggle verification with zero console errors |

---

## Database & Migration Status (Live Supabase vs SQL Files)

> [!IMPORTANT]
> Per project database safety rules, SQL migrations `003`, `004`, and `005` were created as SQL files only and have **NOT** been executed against live Supabase. Backend services include `SchemaCapabilities` guards so read paths remain non-crashing against live `001` Supabase while write paths requiring newer columns/tables fail safely with `409 SCHEMA_MIGRATION_REQUIRED`.

| Migration File | Live Supabase Status | Contents |
| :--- | :--- | :--- |
| [backend/sql/001_schema_and_rls.sql](backend/sql/001_schema_and_rls.sql) | Applied | Base `profiles`, `reports`, `detection_logs`, private bucket policies, direct-write revocations |
| [backend/sql/002_verify_security.sql](backend/sql/002_verify_security.sql) | Verified | RLS & privilege verification checks |
| [backend/sql/003_priority1_categories_and_area.sql](backend/sql/003_priority1_categories_and_area.sql) | **Pending Operator Approval** | Expands `issue_type` constraint to 7 categories, adds `reports.area_name` + public partial index |
| [backend/sql/004_priority2_lifecycle_and_evidence.sql](backend/sql/004_priority2_lifecycle_and_evidence.sql) | **Pending Operator Approval** | Lifecycle status constraint (`submitted`, `in_progress`), resolution columns, trigger-enforced `report_status_history` |
| [backend/sql/005_priority3_intelligence_and_notifications.sql](backend/sql/005_priority3_intelligence_and_notifications.sql) | **Pending Operator Approval** | `report_verifications` (`uq_report_verifications_report_user`) + `notifications` (`uq_notifications_user_transition`) + RLS |

---

## Latest Test & Build Results

- **Backend Test Suite**: `backend/.venv/Scripts/python.exe -m pytest -v tests/unit tests/api` -> **26 passed, 0 failed** in `6.43s` (SQLite `:memory:` DB with full schema + `FakeStorage` + `FakeDetector` dependency overrides for API integration suite).
- **TypeScript (`tsc`)**: `cd frontend && npx tsc --noEmit` -> **exit 0**.
- **ESLint**: `cd frontend && npm run lint` (`eslint src`) -> **exit 0**.
- **Next.js Production Build**: `cd frontend && npm run build` (`Next.js 16.5.0 Turbopack`) -> **exit 0**, `11/11` routes compiled.
- **Impeccable Design Audit**: `.\.agents\skills\impeccable\scripts\impeccable.cmd detect --json frontend/src` -> **`[]` (0 findings)**.
- **Local Server + Browser Verification**: Verified `http://localhost:8000` (`/ready` HTTP `200`, `model_loaded: true`; `/api/v1/public/area-health` HTTP `200`; `/api/v1/notifications` HTTP `401`; `/openapi.json` HTTP `200` with 21 paths) and `http://localhost:3000` (`/` in English & Bangla `বাংলা`, `/map` desktop `1280x800` & mobile `390x844` with zero console errors and zero horizontal overflow).

---

## Remaining Limitations & Deployment Caveats

1. **Live Supabase Schema Sync**: Until `003`, `004`, and `005` are reviewed and executed on live Supabase, new-schema writes (expanded categories, `area_name`, `report_status_history` inserts, resolution evidence columns, community votes, and DB notifications) cannot persist to live PostgreSQL.
2. **Cloud Deployment vs Local Workspace**: Render (`https://metrolens-7ova.onrender.com`) and Vercel (`https://metrolens24.vercel.app`) track the remote `main` branch and do not reflect uncommitted local Priority 1–3 code (`git push` / deploy withheld per project constraints).
3. **Docker Build Untested Locally**: `docker` CLI is unavailable in the local Windows environment, so `backend/Dockerfile` runtime parity on Render Free (`512 MB RAM`, `0.1 CPU`) remains unverified on a live container.
4. **In-Memory API Rate Limiting**: `slowapi` uses per-process memory (`--workers 1`), which resets across process restarts or cold sleeps on Render Free.
5. **No Automated External Dispatch / Multi-Class Vision AI**: AI inference screens potholes only; all severity heuristics (`heuristic_bbox`) and priority scores (`rule_based`) remain advisory and unintegrated with municipal dispatch APIs.
