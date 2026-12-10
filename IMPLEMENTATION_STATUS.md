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
| Civic Points, Levels & Badges (`GET /me/contributions`) | Implemented & Verified | Deterministic scoring from real rows; unit tests + API test for submit / moderator-verify / community-confirmation |
| Google OAuth Sign-In (`/auth/callback`) | Implemented & Verified | Supabase `signInWithOAuth` + callback session handoff; `tsc`, ESLint and production build clean (requires Google provider enabled in Supabase dashboard) |

---

## Database & Migration Status (Live Supabase)

> [!NOTE]
> All SQL migrations `001`–`005` have been applied in order to live Supabase PostgreSQL, with Row Level Security (`rowsecurity = true`) and strict privilege revocations verified across all 6 `public` tables (`SchemaCapabilities`: all 5 capability flags `True`).

| Migration File | Live Supabase Status | Contents |
| :--- | :--- | :--- |
| [backend/sql/001_schema_and_rls.sql](backend/sql/001_schema_and_rls.sql) | Applied | Base `profiles`, `reports`, `detection_logs`, private bucket policies, direct-write revocations |
| [backend/sql/002_verify_security.sql](backend/sql/002_verify_security.sql) | Verified | RLS & privilege verification checks |
| [backend/sql/003_priority1_categories_and_area.sql](backend/sql/003_priority1_categories_and_area.sql) | Applied & Verified | Expands `issue_type` constraint to 7 categories, adds `reports.area_name` + public partial index |
| [backend/sql/004_priority2_lifecycle_and_evidence.sql](backend/sql/004_priority2_lifecycle_and_evidence.sql) | Applied & Verified | Lifecycle status constraint (`submitted`, `in_progress`), resolution columns, trigger-enforced `report_status_history` |
| [backend/sql/005_priority3_intelligence_and_notifications.sql](backend/sql/005_priority3_intelligence_and_notifications.sql) | Applied & Verified | `report_verifications` (`uq_report_verifications_report_user`) + `notifications` (`uq_notifications_user_transition`) + RLS |
| [backend/sql/006_audit_hardening.sql](backend/sql/006_audit_hardening.sql) | Pending Operator Apply | Fixes `report_status_history` cascade/set-null trigger, aligns `in_progress` public partial indexes, tightens `report_verifications` RLS SELECT policy |

---

## Latest Test & Build Results

- **Backend Test Suite**: `backend/.venv/Scripts/python.exe -m pytest -v tests/unit tests/api` -> **67 passed, 0 failed** (SQLite `:memory:` DB with full schema + `FakeStorage` + `FakeDetector` dependency overrides for API integration suite).
- **TypeScript (`tsc`)**: `cd frontend && npx tsc --noEmit` -> **exit 0**.
- **ESLint**: `cd frontend && npm run lint` (`eslint src`) -> **exit 0** (0 errors, 0 warnings).
- **Next.js Production Build**: `cd frontend && npx next build --webpack` -> **exit 0**, `12/12` routes compiled (`/`, `/_not-found`, `/admin`, `/admin/reports`, `/auth/callback`, `/dashboard`, `/login`, `/map`, `/register`, `/report/new`, `/reports`, `/reports/[id]`). *(note: Turbopack worker IPC hits `EACCES 127.0.0.1` in this Windows environment; webpack build succeeded cleanly)*
- **Impeccable Design Audit**: `.\.agents\skills\impeccable\scripts\impeccable.cmd detect --json frontend/src` -> **`[]` (0 findings)**.
- **Local Server + Browser Verification**: Verified `http://localhost:8000` (`/ready` HTTP `200`, `model_loaded: true`; `/api/v1/public/area-health` HTTP `200`; `/api/v1/notifications` HTTP `401`; `/openapi.json` HTTP `200` with 21 paths) and `http://localhost:3000` (`/` in English & Bangla `বাংলা`, `/map` desktop `1280x800` & mobile `390x844` with zero console errors and zero horizontal overflow).

---

## Remaining Limitations & Deployment Caveats

1. **Cloud Deployment Rebuild Timing**: Priority 1–3 commits were pushed to `origin/main`; live Vercel (`https://metrolens24.vercel.app`) and Render (`https://metrolens-7ova.onrender.com`) depend on each provider's build/deploy completion from `main`.
2. **Docker Build Untested Locally**: `docker` CLI is unavailable in the local Windows environment, so `backend/Dockerfile` runtime parity on Render Free (`512 MB RAM`, `0.1 CPU`) remains unverified locally until inspected on Render logs.
3. **In-Memory API Rate Limiting**: `slowapi` uses per-process memory (`--workers 1`), which resets across process restarts or cold sleeps on Render Free.
4. **No Automated External Dispatch / Multi-Class Vision AI**: AI inference screens potholes only; all severity heuristics (`heuristic_bbox`) and priority scores (`rule_based`) remain advisory and unintegrated with municipal dispatch APIs.
5. **Google OAuth Requires Dashboard Configuration**: The frontend now offers `Continue with Google`, but the provider must be enabled in Supabase (`Authentication → Providers → Google` with a Google Cloud OAuth client) and `…/auth/callback` must be added to the Supabase redirect allow-list for both `localhost:3000` and the deployed Vercel origin. No secret is stored in the frontend.
6. **Civic Points Are Recognition Only**: Points/levels/badges are derived at request time from `reports` and `report_verifications` (no new tables, no migration). They are personal progress indicators only — there is deliberately no public leaderboard, no payout, and no government recognition claim.
7. **Demo Seed Is Explicitly Labelled**: `backend/scripts/seed_demo_reports.py` populates 6 walkthrough rows (3 DNCC + 3 DSCC real coordinates, statuses `verified`/`in_progress`/`resolved`/`pending`). It is dry-run by default, requires `--confirm` to write, prefixes every description with `[DEMO]`, sets no AI flags, and supports `--clean --confirm`. Because live `profiles.id` references `auth.users(id)`, it provisions `demo.citizen@metrolens.app` / `demo.admin@metrolens.app` via the Supabase Admin API and prints one-time random passwords; it never reuses a real citizen account. Leaving the rows in production means showing non-citizen data on the public map, so run `--clean --confirm` after the demo.
8. **No Admin Account Exists Yet on Live**: live `profiles` currently holds three `citizen` rows and zero `admin`, so `/admin` returns `403` for every login. Promote someone (or use the seeded demo moderator) before demonstrating verification.
