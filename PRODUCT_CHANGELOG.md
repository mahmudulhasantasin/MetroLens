# MetroLens Product Changelog

All notable engineering and product changes implemented across Priorities 1–3 on the working tree (local branch; unpushed).

## Priority 3 — Civic Intelligence, Community Trust & Localization

### Backend (`backend/`)
- **Migration 005 SQL Draft (`backend/sql/005_priority3_intelligence_and_notifications.sql`)**: Added `report_verifications` (unique `(report_id, user_id)`) and `notifications` (unique `(user_id, transition_key)`) with RLS enabled and direct `anon`/`authenticated` writes revoked (file saved only; not executed against live Supabase).
- **Deterministic Rule-Based Priority (`backend/app/services/priority.py`)**: Implemented `compute_rule_based_priority()` scoring `0–100` (`low`, `medium`, `high`, `critical`) from severity points, issue category weight, open days (excluding `resolved`/`rejected`), and community confirmations, always tagged `source="rule_based"` with plain-language `reasons`.
- **Duplicate Check, Community Verifications & Area Health (`backend/app/api/v1/reports.py`, `backend/app/services/reports.py`)**:
  - `GET /api/v1/reports/check-duplicates` — proximity radius matching (`25–2000 m`) for active/approved reports of matching category without exposing reporter PII or private media.
  - `POST` / `DELETE /api/v1/reports/{report_id}/verify` — idempotent-guarded community confirmations for public `verified`/`in_progress` hazards (`409 ALREADY_VERIFIED` on duplicate votes).
  - `GET /api/v1/public/area-health` — transparent neighborhood summary aggregated strictly from moderator-approved reports with explicit `methodology` and non-official `disclaimer`.
  - Updated `GET /api/v1/reports/public` to accept optional Bearer auth (`get_optional_user`) to hydrate `viewer_verified` and batched `verification_count` + `priority`.
- **In-App Notifications (`backend/app/api/v1/notifications.py`, `backend/app/services/notifications.py`, `backend/app/services/admin.py`)**:
  - Created deduplicated notifications via nested savepoint on admin status transitions and resolution evidence completion.
  - Added owner-scoped endpoints: `GET /api/v1/notifications`, `PATCH /api/v1/notifications/{notification_id}/read` (`403` for non-owners), and `POST /api/v1/notifications/read-all`.
- **CORS & Security (`backend/app/main.py`, `backend/app/core/security.py`)**: Enabled `DELETE` in `CORSMiddleware` `allow_methods`; added `get_optional_user`.

### Frontend (`frontend/`)
- **Bilingual EN / বাংলা Localization (`frontend/src/lib/i18n/translations.ts`, `frontend/src/components/LocaleProvider.tsx`)**: Added navbar language toggle (`EN` / `বাংলা`) using `useSyncExternalStore` + `localStorage` and `Noto Sans Bengali` typography across Navbar, Footer, Landing, Auth, Report Submission, Public Map, Dashboard, My Reports, Report Detail, and status/category/severity/priority badges while keeping UUIDs/tracking IDs and API contracts in English.
- **In-App Notification Center (`frontend/src/components/Navbar.tsx`)**: Added notification bell badge with unread count, dropdown list, single-item mark-read, and "Mark all read" control.
- **Duplicate Warning Banner (`frontend/src/app/report/new/page.tsx`)**: Checks nearby duplicates when coordinates & category are selected and shows an advisory warning with distance in meters.
- **Public Map & Report Detail Intelligence (`frontend/src/app/map/page.tsx`, `frontend/src/app/reports/[id]/page.tsx`, `frontend/src/components/StatusBadges.tsx`)**: Added `PriorityBadge` with rule-based reasons, interactive community confirmation toggle for signed-in users, and the public Area Health Overview grid below the map.

---

## Priority 2 — Admin Command Center & Report Lifecycle

- **Migration 004 SQL Draft (`backend/sql/004_priority2_lifecycle_and_evidence.sql`)**: Added normalized `submitted` status constraint, resolution evidence columns on `reports`, and append-only `report_status_history` protected by database trigger `guard_status_history_immutable()` and RLS (saved as SQL file only).
- **Lifecycle Enforcement & Audit History (`backend/app/services/admin.py`, `backend/app/api/v1/admin.py`, `backend/app/api/v1/reports.py`)**: Enforced valid state-machine transitions (`pending`/`submitted -> under_review -> verified -> in_progress -> resolved`, or `rejected` with mandatory `>= 3` char reason), wrote audit history rows, added `GET /api/v1/reports/{report_id}/history` (sanitizing moderator UUID for citizen owners), and added `POST /api/v1/admin/reports/{report_id}/resolution-evidence` uploading EXIF-stripped images to private `resolutions/{report_id}/...` keys.
- **Admin Command Center UI (`frontend/src/app/admin/page.tsx`, `frontend/src/app/admin/reports/page.tsx`, `frontend/src/components/AdminShell.tsx`)**: Implemented database-backed KPIs, status/category/severity/area distributions, recent activity table, ONNX inference metrics, filterable/searchable moderation queue with pagination, confirmation dialogs, rejection reason modal, and resolution evidence upload modal.

---

## Priority 1 — Design System, 7 Civic Categories, Citizen Dashboard & Public Map

- **Migration 003 SQL Draft (`backend/sql/003_priority1_categories_and_area.sql`)**: Expanded `issue_type` check constraint to 7 categories and added `area_name` column (saved as SQL file only).
- **Design System & Primitives (`frontend/src/app/globals.css`, `frontend/src/components/ui/*`, `frontend/src/components/ThemeProvider.tsx`)**: Established cohesive civic-tech theme tokens, light/dark toggle, accessible reusable UI primitives (`Button`, `Card`, `Badge`, `Dialog`, `Input`, `Select`, `Textarea`, `ToastProvider`, `Skeleton`, `EmptyState`, `PageHeader`, `AuthGate`), `error.tsx`, and `not-found.tsx`.
- **7-Category Workflow & Public Map (`frontend/src/app/report/new/page.tsx`, `frontend/src/app/map/page.tsx`, `frontend/src/app/dashboard/page.tsx`, `frontend/src/app/reports/*`)**: AI screening restricted strictly to `pothole`, added report preview/tracking ID (`ML-XXXXXXXX`), `ReportTimeline`, real DB citizen dashboard stats + opt-in nearby hazards, filterable Map/List public view, batched signed URL generation (`create_signed_urls`), and `SafeExceptionMiddleware`.
