# CivicEye AI — Database Design

## 1. Entity Relationship Diagram

```mermaid
erDiagram
    AUTH_USERS {
        uuid id PK
        text email
        timestamptz created_at
    }
    PROFILES {
        uuid id PK, FK
        text full_name
        text role
        timestamptz created_at
        timestamptz updated_at
    }
    REPORTS {
        uuid id PK
        uuid user_id FK
        text issue_type
        text description
        text image_path
        double_precision latitude
        double_precision longitude
        text location_source
        boolean ai_detected
        boolean user_confirmed_ai
        double_precision ai_confidence
        jsonb bounding_boxes
        text severity
        text severity_source
        text status
        text admin_notes
        uuid reviewed_by FK
        timestamptz reviewed_at
        timestamptz created_at
        timestamptz updated_at
    }
    DETECTION_LOGS {
        uuid id PK
        uuid user_id FK
        uuid report_id FK
        text model_name
        text model_version
        integer inference_duration_ms
        double_precision max_confidence
        integer detection_count
        jsonb detections
        integer image_width
        integer image_height
        text image_mime_type
        text status
        text error_code
        timestamptz created_at
    }

    AUTH_USERS ||--|| PROFILES : "1:1 profile"
    PROFILES ||--o{ REPORTS : "submits"
    PROFILES ||--o{ REPORTS : "reviews (reviewed_by)"
    PROFILES ||--o{ DETECTION_LOGS : "triggers"
    REPORTS ||--o{ DETECTION_LOGS : "associated_with"
```

## 2. Table Definitions

### 2.1 `public.profiles`
Stores application role and display metadata linked 1:1 with `auth.users`.

| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE` | Matches Supabase Auth `sub` claim |
| `full_name` | `text` | `NULL` | Display name (never exposed publicly) |
| `role` | `text` | `NOT NULL DEFAULT 'citizen' CHECK (role IN ('citizen', 'admin'))` | Trusted role; client cannot self-elevate |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Maintained by trigger |

### 2.2 `public.reports`
Stores citizen hazard submissions, AI detection metadata, and admin moderation state.

| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | |
| `user_id` | `uuid` | `NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE` | Reporter |
| `issue_type` | `text` | `NOT NULL CHECK (issue_type IN ('pothole', 'garbage', 'waterlogging', 'other'))` | Only `pothole` uses AI |
| `description` | `text` | `NOT NULL CHECK (char_length(description) BETWEEN 10 AND 2000)` | User-provided |
| `image_path` | `text` | `NOT NULL` | Private bucket key (`reports/<uid>/<uuid>.<ext>`) |
| `latitude` | `double precision` | `NOT NULL CHECK (latitude BETWEEN -90 AND 90)` | |
| `longitude` | `double precision` | `NOT NULL CHECK (longitude BETWEEN -180 AND 180)` | |
| `location_source` | `text` | `NOT NULL DEFAULT 'manual' CHECK (location_source IN ('gps', 'manual'))` | Provenance |
| `ai_detected` | `boolean` | `NOT NULL DEFAULT false` | True only if AI returned >= 1 detection |
| `user_confirmed_ai` | `boolean` | `NULL` | True/false when AI ran; NULL for manual issues |
| `ai_confidence` | `double precision` | `NULL CHECK (ai_confidence IS NULL OR (ai_confidence >= 0 AND ai_confidence <= 1))` | Max detection confidence |
| `bounding_boxes` | `jsonb` | `NOT NULL DEFAULT '[]'::jsonb` | Array of `{class_name, confidence, bbox}` |
| `severity` | `text` | `NOT NULL DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high'))` | |
| `severity_source` | `text` | `NOT NULL DEFAULT 'user_provided' CHECK (severity_source IN ('heuristic_bbox', 'user_provided', 'admin_verified'))` | Provenance |
| `status` | `text` | `NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'under_review', 'verified', 'resolved', 'rejected'))` | State machine |
| `admin_notes` | `text` | `NULL` | Internal moderation notes |
| `reviewed_by` | `uuid` | `NULL REFERENCES public.profiles(id) ON DELETE SET NULL` | Admin who last changed status |
| `reviewed_at` | `timestamptz` | `NULL` | Timestamp of last status review |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Maintained by trigger |

### 2.3 `public.detection_logs`
Audit, server-trusted detection payload, and latency telemetry for ONNX Runtime invocations (no raw image data or EXIF stored).

| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Returned as `detection_log_id` |
| `user_id` | `uuid` | `NULL REFERENCES public.profiles(id) ON DELETE SET NULL` | Triggering user |
| `report_id` | `uuid` | `NULL REFERENCES public.reports(id) ON DELETE SET NULL` | Linked when report is submitted |
| `model_name` | `text` | `NOT NULL` | e.g., `yolov8s-rdd-pothole` |
| `model_version` | `text` | `NOT NULL` | Documented artifact version/SHA prefix |
| `inference_duration_ms` | `integer` | `NOT NULL CHECK (inference_duration_ms >= 0)` | Wall-clock ms |
| `max_confidence` | `double precision` | `NULL` | Null if 0 detections |
| `detection_count` | `integer` | `NOT NULL DEFAULT 0` | Post-NMS count |
| `detections` | `jsonb` | `NOT NULL DEFAULT '[]'::jsonb` | Server-computed boxes for integrity check on submit |
| `image_width` | `integer` | `NOT NULL` | Original image width |
| `image_height` | `integer` | `NOT NULL` | Original image height |
| `image_mime_type` | `text` | `NOT NULL` | Validated MIME type |
| `status` | `text` | `NOT NULL CHECK (status IN ('success', 'error', 'timeout'))` | |
| `error_code` | `text` | `NULL` | Sanitized error identifier |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | |

## 3. Indexes

- `idx_reports_user_id_created_at` on `reports (user_id, created_at DESC)` — fast Citizen "My Reports" pagination.
- `idx_reports_public_status_type` on `reports (status, issue_type, created_at DESC)` — fast public map & admin filtering.
- `idx_reports_geo_public` on `reports (latitude, longitude) WHERE status IN ('verified', 'resolved')` — bounding-box spatial viewport queries without requiring PostGIS extensions for MVP.
- `idx_detection_logs_created_at` on `detection_logs (created_at DESC)` — admin telemetry queries.

## 4. Valid Status Transitions

| Current Status | Allowed Next Statuses | Actor |
| :--- | :--- | :--- |
| `pending` | `under_review`, `verified`, `rejected` | Admin |
| `under_review` | `verified`, `rejected`, `resolved` | Admin |
| `verified` | `resolved`, `rejected` | Admin |
| `resolved` | `under_review` | Admin (reopen) |
| `rejected` | `under_review` | Admin (reopen) |

Citizens cannot change `status`. Citizens may only update `description`, `latitude`, `longitude`, or `severity` (when `severity_source = 'user_provided'`) while `status = 'pending'`.

## 5. Row Level Security (RLS) & FastAPI Service Boundary

FastAPI connects to Supabase PostgreSQL via `DATABASE_URL` (server-side SQLAlchemy) and enforces ownership/role authorization explicitly in service queries; it uses `SUPABASE_SERVICE_ROLE_KEY` exclusively for private Storage operations (`report-images`). Supabase RLS is enabled on `profiles`, `reports`, and `detection_logs` as defense-in-depth against any direct browser/PostgREST calls using the public anon key.

### Helper Function
`public.is_admin()` (`SECURITY DEFINER`, `STABLE`): checks `EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')`.

### `profiles` Policies & Grants
- **Grants**: Direct `INSERT`, `UPDATE`, `DELETE` revoked from `anon` and `authenticated`; `SELECT` granted to `authenticated` only. Trigger `trg_guard_profile_role_change` additionally blocks any `role` change by `anon`/`authenticated`.
- **SELECT**: `auth.uid() = id OR public.is_admin()`
- **INSERT**: Trigger `on_auth_user_created` creates the profile with `role = 'citizen'` automatically.

### `reports` Policies & Grants
- **Grants**: Direct `INSERT`, `UPDATE`, `DELETE` revoked from `anon` and `authenticated` (FastAPI owns all mutations via `DATABASE_URL`). `SELECT` granted to `authenticated` only.
- **SELECT (Owner/Admin)**: `auth.uid() = user_id OR public.is_admin()`.
- **SELECT (Public)**: No direct `anon` SELECT on `public.reports`. Public map reads go through FastAPI `GET /api/v1/reports/public`.

### `detection_logs` Policies & Grants
- **Grants**: `SELECT` granted to `authenticated` only; `INSERT`/`UPDATE`/`DELETE` revoked from `anon` and `authenticated`.
- **SELECT**: `public.is_admin() OR auth.uid() = user_id`.

### Supabase Storage (`report-images` bucket)
- Bucket configured as **Private** (`public = false`).
- No anonymous `SELECT` or public bucket URLs.
- FastAPI uploads objects using the service-role client and issues short-lived signed URLs (`300s` TTL) only to the report's owner (`user_id == current_user.id`) or an `admin`.

## 6. Data Privacy Considerations

- **No EXIF GPS leakage**: Re-encoding or stripping EXIF metadata on upload removes embedded camera serial numbers or unintended home-location tags while preserving pixel dimensions.
- **No PII in public responses**: Public endpoints never return `email`, `full_name`, `user_id`, `admin_notes`, or `image_path`.
- **Trusted Admin Promotion**: Admin accounts are provisioned exclusively via a documented SQL migration / CLI script executed by the project owner.
