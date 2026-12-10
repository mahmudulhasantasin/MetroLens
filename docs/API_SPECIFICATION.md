# MetroLens — API Specification

Base URL prefix for application endpoints: `/api/v1`  
Interactive OpenAPI docs: `/docs` (Swagger UI) and `/openapi.json` (enabled in dev; disabled automatically when `APP_ENV=production` unless `ENABLE_API_DOCS=true`).

## 1. Conventions

- **Authentication**: `Authorization: Bearer <supabase_jwt>` header.
- **Standard Error Format**:
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable description",
    "details": {}
  }
}
```
- **Common Status Codes**: `200 OK`, `201 Created`, `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, `409 Conflict` (invalid state transition), `413 Payload Too Large`, `422 Unprocessable Entity`, `429 Too Many Requests`, `503 Service Unavailable`, `504 Gateway Timeout`.

---

## 2. Health Endpoints

### `GET /health`
- **Auth**: Public
- **Response (`200 OK`)**: `{"status": "ok", "service": "metrolens-api"}`

### `GET /ready` (alias: `GET /health/ready`)
- **Auth**: Public
- **Checks**: Database connectivity (`SELECT 1`) and ONNX model session readiness.
- **Response (`200 OK` / `503 Service Unavailable`)**:
```json
{
  "status": "ready",
  "database": "connected",
  "model_loaded": true,
  "model_name": "yolov8s-pothole",
  "model_version": "peterhdd/pothole-detection-yolov8@best.onnx"
}
```

### `GET /api/v1/config`
- **Auth**: Public
- **Response (`200 OK`)**: `{"ai_screening_enabled": true}` (true iff `DETECTION_PROVIDER != "onnx"` and `GEMINI_API_KEY` is configured). Contains no secrets.

---

## 3. Authentication

### `POST /api/v1/auth/verify`
- **Auth**: Bearer JWT required
- **Behavior**: Verifies JWT via Supabase JWKS / configured verification key; fetches or provisions `profiles` row (`role = 'citizen'`).
- **Response (`200 OK`)**:
```json
{
  "user_id": "550e8400-e29b-41d4-a716-446655440000",
  "email": "citizen@example.com",
  "full_name": "Alex Rivera",
  "role": "citizen"
}
```

---

## 4. Public Statistics & Area Health

### `GET /api/v1/public/stats`
- **Auth**: Public
- **Behavior**: Queries real aggregate counts strictly over public-visible reports (`status IN ('verified', 'in_progress', 'resolved')`, excluding pending/under-review/rejected submissions and exposing zero PII).
- **Response (`200 OK`)**:
```json
{
  "total_reports": 0,
  "verified_reports": 0,
  "resolved_reports": 0
}
```

### `GET /api/v1/public/area-health`
- **Auth**: Public
- **Behavior**: Groups moderator-approved reports (`verified`, `in_progress`, `resolved`) by `area_name` and returns `active_issues`, `resolved_issues`, `high_severity_active`, `resolution_rate_pct`, `health_label` (`Healthy` | `Watch` | `Needs Attention`), explicit `methodology`, and a non-official civic `disclaimer`. Pending and rejected reports are excluded.

---

## 5. AI Detection

### `POST /api/v1/detection/screen` (and backwards-compatible `POST /api/v1/detection/potholes`)
- **Auth**: Bearer JWT required (`citizen` or `admin`)
- **Content-Type**: `multipart/form-data` (`file`: image binary, `issue_type`: optional category defaulting to `pothole`)
- **Behavior**: Runs direct Google Gemini Vision API (`DETECTION_PROVIDER=llm_with_onnx_fallback`, default `gemini-3.5-flash-lite`) across all 7 civic categories with structured JSON bounding boxes and category suggestion, falling back automatically to local YOLOv8s ONNX (`peterhdd/pothole-detection-yolov8@best.onnx`) for potholes when `GEMINI_API_KEY` is absent or unavailable.
- **Validation**:
  - Allowed MIME/magic bytes: `image/jpeg`, `image/png`, `image/webp`.
  - Max upload size: `MAX_UPLOAD_SIZE_MB` (default `5` MB).
  - Max dimensions: `4096 x 4096` px; min dimensions: `64 x 64` px.
- **Response (`200 OK`)**:
```json
{
  "success": true,
  "detection_log_id": "9c2e1c4a-8d70-4c9a-9f11-2b4f8c9a1234",
  "provider": "gemini",
  "model": "gemini-2.5-flash",
  "model_version": "google/gemini-2.5-flash",
  "inference_time_ms": 620,
  "image_width": 1280,
  "image_height": 720,
  "suggested_issue_type": "pothole",
  "advisory_summary": "Visible asphalt crater in the roadway lane.",
  "heuristic_severity": "medium",
  "severity_note": "Heuristic estimate based on detected bounding-box area ratio, not an AI severity prediction.",
  "detections": [
    {
      "class_name": "pothole",
      "confidence": 0.84,
      "bbox": {
        "x1": 310,
        "y1": 420,
        "x2": 580,
        "y2": 610
      }
    }
  ]
}
```
*(Values above are illustrative schema examples, not measured outputs on real road photos.)*

---

## 6. Citizen & Public Reports

### `POST /api/v1/reports`
- **Auth**: Bearer JWT required
- **Content-Type**: `multipart/form-data`
- **Fields**:
  - `file`: image binary (validated identically to detection endpoint; stripped of EXIF before private Storage upload)
  - `issue_type`: `pothole | waterlogging | garbage | broken_streetlight | damaged_sidewalk | road_sign_damage | other`
  - `area_name`: optional string (up to 160 chars)
  - `description`: string (10–2000 chars)
  - `latitude`: float (`-90` to `90`)
  - `longitude`: float (`-180` to `180`)
  - `location_source`: `gps | manual`
  - `severity`: `low | medium | high`
  - `severity_source`: `heuristic_bbox | user_provided`
  - `detection_log_id`: UUID | null (when provided for `pothole`, backend verifies `detection_logs.user_id == current_user.id`, hydrates server-computed `ai_detected`, `ai_confidence`, and `bounding_boxes` from the log rather than trusting client JSON, and links `detection_logs.report_id`)
  - `user_confirmed_ai`: boolean | null (required when `detection_log_id` has detections; `null` for non-AI issue types)
- **Response (`201 Created`)**: Full `ReportDetail` schema with initial status (`submitted`, normalized cleanly alongside legacy `pending`) and transparent `rule_based` `priority` assessment.

### `GET /api/v1/reports/check-duplicates`
- **Auth**: Bearer JWT required
- **Query Params**: `issue_type`, `lat`, `lng`, `radius_m` (default `150`, bounds `50..500`)
- **Behavior**: Returns only public-visible (`verified`, `in_progress`, `resolved`) nearby reports matching `issue_type` within `radius_m` with `distance_meters` and PII-scrubbed excerpt, plus an aggregate `pending_nearby_count` integer (zero unmoderated details, reporter PII, or private photo URLs).

### `GET /api/v1/reports/me`
- **Auth**: Bearer JWT required
- **Query Params**: `status` (optional), `issue_type` (optional), `page` (default `1`), `page_size` (default `20`, max `50`).
- **Response (`200 OK`)**:
```json
{
  "items": [],
  "total": 0,
  "page": 1,
  "page_size": 20,
  "summary": {
    "total": 0,
    "pending": 0,
    "under_review": 0,
    "verified": 0,
    "resolved": 0,
    "rejected": 0
  }
}
```

### `GET /api/v1/reports/public`
- **Auth**: Public (optional Bearer JWT to hydrate `viewer_verified`)
- **Behavior**: Returns **only** reports where `status IN ('verified', 'in_progress', 'resolved')`. Strips `user_id`, `image_path`, `resolution_image_path`, `resolution_notes`, `admin_notes`, and `reviewed_by`. Includes batched `verification_count`, optional `viewer_verified`, and transparent `rule_based` `priority`.
- **Query Params**: `issue_type` (optional), `status` (`verified | in_progress | resolved`, optional), `severity` (`low | medium | high`), `search`, `lat`, `lng`, `radius_km`, `min_lat`, `max_lat`, `min_lng`, `max_lng`, `page` (default `1`), `page_size` (default `50`, max `100`).
- **Response (`200 OK`)**: Paginated list of `PublicReportItem`.

### `GET /api/v1/reports/public/{report_id}`
- **Auth**: Public (optional Bearer JWT to hydrate `viewer_verified`)
- **Behavior**: Returns a single public-visible (`verified`, `in_progress`, `resolved`) `PublicReportItem` with PII-scrubbed description and zero private fields (`404` otherwise).

### `GET /api/v1/reports/{report_id}`
- **Auth**: Bearer JWT required (`owner` or `admin`)
- **Behavior**: Returns full `ReportDetail` including short-lived signed `image_url` (`1800s` TTL), `resolution_image_url` (`1800s` TTL when `status == 'resolved'`), `verification_count`, `priority` (`rule_based`), and append-only `status_history` (with moderator UUID omitted for non-admin owners). Returns `403` if another citizen requests it.

### `GET /api/v1/reports/{report_id}/history`
- **Auth**: Bearer JWT required (`owner` or `admin`)
- **Behavior**: Returns ordered status transition events from `report_status_history`.

### `POST /api/v1/reports/{report_id}/verify` & `DELETE /api/v1/reports/{report_id}/verify`
- **Auth**: Bearer JWT required
- **Behavior**: Allows authenticated citizens/moderators to confirm or withdraw confirmation on `verified` / `in_progress` public reports. Duplicate votes return `409 Conflict` (`ALREADY_VERIFIED`). Pending/rejected/resolved reports cannot be verified (`409 Conflict`).

### `PATCH /api/v1/reports/{report_id}`
- **Auth**: Bearer JWT required (`owner` only)
- **Constraint**: Allowed **only** while `status IN ('pending', 'submitted')`; otherwise returns `409 Conflict`.
- **Request JSON** (all optional): `description`, `area_name`, `latitude`, `longitude`, `location_source`, `severity`.
- **Response (`200 OK`)**: Updated `ReportDetail`.

---

## 7. In-App Notifications

### `GET /api/v1/notifications`
- **Auth**: Bearer JWT required (owner-scoped)
- **Query Params**: `page` (`>= 1`), `page_size` (`1..50`)
- **Response (`200 OK`)**: `{"items": [...], "unread_count": 0, "total": 0}`

### `PATCH /api/v1/notifications/{notification_id}/read`
- **Auth**: Bearer JWT required (owner-only; returns `403 Forbidden` for another user's notification)
- **Response (`200 OK`)**: Updated `NotificationItem`.

### `POST /api/v1/notifications/read-all`
- **Auth**: Bearer JWT required
- **Response (`200 OK`)**: `{"marked_read": <int>}`

---

## 7.1 Citizen Civic Points (Recognition Only)

### `GET /api/v1/me/contributions`
- **Auth**: Bearer JWT required (own profile only; no user id parameter exists)
- **Computation**: Derived at request time from real rows — no points table, no client input.
  - `submitted` = own reports with `status != 'rejected'` × `10`
  - `verified` = own reports with `status IN ('verified','in_progress','resolved')` × `25`
  - `confirmations` = `report_verifications` rows the caller cast on **another citizen's** report × `5` (self-confirmation earns nothing)
- **Response (`200 OK`)**: `ContributionSummary`
  ```json
  {
    "points": 35,
    "level": { "code": "new_voice", "label_en": "New Voice", "label_bn": "নতুন কণ্ঠ", "min_points": 0 },
    "next_level": { "code": "street_scout", "label_en": "Street Scout", "label_bn": "পথ-পর্যবেক্ষক", "min_points": 50 },
    "points_to_next_level": 15,
    "progress_pct": 70,
    "breakdown": [
      { "key": "submitted", "label_en": "Hazard reports submitted", "label_bn": "জমা দেওয়া সমস্যা রিপোর্ট", "count": 1, "points_each": 10, "points": 10 },
      { "key": "verified", "label_en": "Reports verified or actioned", "label_bn": "যাচাই বা পদক্ষেপ নেওয়া রিপোর্ট", "count": 1, "points_each": 25, "points": 25 },
      { "key": "confirmations", "label_en": "Community confirmations", "label_bn": "কমিউনিটি কনফার্মেশন", "count": 0, "points_each": 5, "points": 0 }
    ],
    "badges": [{ "code": "first_report", "label_en": "First Record", "label_bn": "প্রথম রেকর্ড", "earned": true, "description_en": "Submit your first civic hazard report.", "description_bn": "প্রথম নাগরিক সমস্যা রিপোর্ট জমা দিন।" }],
    "award_rules": { "submitted": 10, "verified": 25, "confirmation": 5 },
    "disclaimer_en": "…",
    "disclaimer_bn": "…"
  }
  ```
- **Privacy**: The response never includes reporter identity, photo paths, or any other citizen's data, and it is not exposed publicly — there is no leaderboard endpoint by design.

---

## 8. Admin Endpoints

### `GET /api/v1/admin/reports`
- **Auth**: Bearer JWT + `role == 'admin'` (`403 Forbidden` otherwise)
- **Query Params**: `status`, `issue_type`, `severity`, `ai_detected` (`true|false`), `search`, `page`, `page_size`.
- **Response (`200 OK`)**: Paginated `AdminReportsResponse` with batched signed URLs, `verification_count`, and `priority`.

### `PATCH /api/v1/admin/reports/{report_id}/status`
- **Auth**: Bearer JWT + `role == 'admin'`
- **Behavior**: Enforces valid transition state machine, requires mandatory reason (`>= 3` chars) when `status == 'rejected'`, updates `admin_verified` severity when supplied, records append-only `report_status_history`, and creates a deduplicated owner notification.

### `POST /api/v1/admin/reports/{report_id}/resolution-evidence`
- **Auth**: Bearer JWT + `role == 'admin'`
- **Content-Type**: `multipart/form-data` (`file`, `resolution_notes`, `mark_resolved` default `true`)
- **Behavior**: Validates uploaded image in memory, strips EXIF, uploads to private `resolutions/{report_id}/...` bucket key, optionally marks `resolved` (validating prior state), records audit history + owner notification.

### `GET /api/v1/admin/analytics`
- **Auth**: Bearer JWT + `role == 'admin'`
- **Response (`200 OK`)**: Live SQL aggregations (`total_reports`, `reports_by_status`, `reports_by_issue_type`, `reports_by_severity`, `area_distribution`, `recent_activity`, `ai_metrics`, `daily_counts`).
