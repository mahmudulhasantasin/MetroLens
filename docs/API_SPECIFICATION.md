# CivicEye AI — API Specification

Base URL prefix for application endpoints: `/api/v1`  
Interactive OpenAPI docs: `/docs` (Swagger UI) and `/openapi.json` (enabled in dev; configurable in prod).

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
- **Response (`200 OK`)**: `{"status": "ok", "service": "civiceye-api"}`

### `GET /ready` (alias: `GET /health/ready`)
- **Auth**: Public
- **Checks**: Database connectivity (`SELECT 1`) and ONNX model session readiness.
- **Response (`200 OK` / `503 Service Unavailable`)**:
```json
{
  "status": "ready",
  "database": "connected",
  "model_loaded": true,
  "model_name": "yolov8s-rdd-pothole",
  "model_version": "vinothvikas1987/pothole-detection-yolov8@best.onnx"
}
```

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

## 4. Public Statistics (Optional Landing Helper)

### `GET /api/v1/public/stats`
- **Auth**: Public
- **Behavior**: Queries real aggregate counts from `reports` (verified/resolved counts and total submitted counts without exposing PII).
- **Response (`200 OK`)**:
```json
{
  "total_reports": 0,
  "verified_reports": 0,
  "resolved_reports": 0
}
```

---

## 5. AI Detection

### `POST /api/v1/detection/potholes`
- **Auth**: Bearer JWT required (`citizen` or `admin`)
- **Content-Type**: `multipart/form-data` (`file`: image binary)
- **Validation**:
  - Allowed MIME/magic bytes: `image/jpeg`, `image/png`, `image/webp`.
  - Max upload size: `MAX_UPLOAD_SIZE_MB` (default `5` MB).
  - Max dimensions: `4096 x 4096` px; min dimensions: `64 x 64` px.
- **Response (`200 OK`)**:
```json
{
  "success": true,
  "detection_log_id": "9c2e1c4a-8d70-4c9a-9f11-2b4f8c9a1234",
  "model": "yolov8s-rdd-pothole",
  "model_version": "vinothvikas1987/pothole-detection-yolov8@best.onnx",
  "inference_time_ms": 410,
  "image_width": 1280,
  "image_height": 720,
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
  - `issue_type`: `pothole | garbage | waterlogging | other`
  - `description`: string (10–2000 chars)
  - `latitude`: float (`-90` to `90`)
  - `longitude`: float (`-180` to `180`)
  - `location_source`: `gps | manual`
  - `severity`: `low | medium | high`
  - `severity_source`: `heuristic_bbox | user_provided`
  - `detection_log_id`: UUID | null (when provided for `pothole`, backend verifies `detection_logs.user_id == current_user.id`, hydrates server-computed `ai_detected`, `ai_confidence`, and `bounding_boxes` from the log rather than trusting client JSON, and links `detection_logs.report_id`)
  - `user_confirmed_ai`: boolean | null (required when `detection_log_id` has detections; `null` for non-AI issue types)
- **Response (`201 Created`)**: Full `ReportDetail` schema with initial `status: "pending"`.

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
- **Auth**: Public (no token required)
- **Behavior**: Returns **only** reports where `status IN ('verified', 'resolved')`. Strips `user_id`, `image_path`, `admin_notes`, and `reviewed_by`.
- **Query Params**: `issue_type` (optional), `status` (`verified | resolved`, optional), `min_lat`, `max_lat`, `min_lng`, `max_lng` (optional viewport bounds), `page` (default `1`), `page_size` (default `50`, max `100`).
- **Response (`200 OK`)**: Paginated list of `PublicReportItem`.

### `GET /api/v1/reports/{report_id}`
- **Auth**: Bearer JWT required (`owner` or `admin`)
- **Behavior**: Returns full `ReportDetail` including a short-lived signed `image_url` (`300s` TTL). Returns `403` if another citizen requests it.

### `PATCH /api/v1/reports/{report_id}`
- **Auth**: Bearer JWT required (`owner` only)
- **Constraint**: Allowed **only** while `status == 'pending'`; otherwise returns `409 Conflict`.
- **Request JSON** (all optional):
```json
{
  "description": "Updated pothole description near crosswalk",
  "latitude": 23.7808,
  "longitude": 90.4071,
  "location_source": "manual",
  "severity": "high"
}
```
- **Response (`200 OK`)**: Updated `ReportDetail`.

---

## 7. Admin Endpoints

### `GET /api/v1/admin/reports`
- **Auth**: Bearer JWT + `role == 'admin'` (`403 Forbidden` otherwise)
- **Query Params**: `status`, `issue_type`, `ai_detected` (`true|false`), `search` (matches description), `page`, `page_size`.
- **Response (`200 OK`)**: Paginated `AdminReportList` (includes `user_id` and moderation metadata).

### `PATCH /api/v1/admin/reports/{report_id}/status`
- **Auth**: Bearer JWT + `role == 'admin'`
- **Request JSON**:
```json
{
  "status": "verified",
  "admin_notes": "Confirmed pothole hazard on main lane.",
  "severity": "high"
}
```
- **Behavior**: Validates transition against allowed state machine (returns `409 Conflict` on invalid transition). If `severity` is provided, sets `severity_source = 'admin_verified'`. Records `reviewed_by` and `reviewed_at`.
- **Response (`200 OK`)**: Updated `AdminReportDetail`.

### `GET /api/v1/admin/analytics`
- **Auth**: Bearer JWT + `role == 'admin'`
- **Response (`200 OK`)**: Real SQL aggregates from `reports` and `detection_logs`:
```json
{
  "reports_by_status": {
    "pending": 0,
    "under_review": 0,
    "verified": 0,
    "resolved": 0,
    "rejected": 0
  },
  "reports_by_issue_type": {
    "pothole": 0,
    "garbage": 0,
    "waterlogging": 0,
    "other": 0
  },
  "ai_metrics": {
    "total_inferences": 0,
    "avg_inference_time_ms": null,
    "ai_detected_reports": 0,
    "user_confirmed_ai_reports": 0
  },
  "daily_counts": []
}
```
