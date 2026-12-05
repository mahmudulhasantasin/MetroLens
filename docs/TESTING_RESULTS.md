# MetroLens — Local Verification & Smoke Test Results

**Date**: 2026-12-05  
**Environment**: Windows, Python `3.14.4` (`backend/.venv`), `onnxruntime`, `intra_op_num_threads=1`, `enable_mem_pattern=False`.

---

## 1. Automated Backend Tests (`pytest -v tests/unit tests/api`)

- **Result**: **33 passed, 0 failed** (`7.25s`, post-audit hardening fixes).
- **Unit Tests (`tests/unit/test_detection_and_validation.py`)**:
  - `test_valid_jpeg_strips_exif_and_preserves_dims` — PASSED
  - `test_rejects_fake_extension_magic_bytes` — PASSED
  - `test_rejects_oversized_upload` — PASSED
  - `test_rejects_oversized_dimensions_before_pixel_conversion` — PASSED
  - `test_rejects_decompression_bomb_error` — PASSED
  - `test_preprocess_letterbox_shape_and_range` — PASSED
  - `test_postprocess_filters_class_applies_nms_and_unscales` — PASSED
  - `test_heuristic_severity_thresholds` — PASSED
  - `test_validate_model_contract_rejects_out_of_range_class_id` — PASSED
- **Priority Tests (`tests/unit/test_priority.py`)**:
  - `test_rule_based_priority_thresholds_and_factors` — PASSED
  - `test_resolved_report_does_not_accrue_age_points` — PASSED
- **Security & Rate Limit Tests (`tests/unit/test_security_and_rate_limit.py`)**:
  - `test_jwt_accepts_valid_hs256_token` — PASSED
  - `test_jwt_rejects_wrong_issuer` — PASSED
  - `test_jwt_rejects_expired_token` — PASSED
  - `test_jwt_rejects_invalid_signature` — PASSED
  - `test_jwt_fails_closed_when_issuer_config_incomplete` — PASSED
  - `test_jwt_verifies_rs256_via_jwks_with_strict_issuer` — PASSED
  - `test_rate_limit_ignores_xff_when_proxy_untrusted` — PASSED
  - `test_rate_limit_uses_rightmost_proxy_hop_preventing_spoofing` — PASSED
  - `test_rate_limit_key_uses_verified_user_id_and_falls_back_to_ip` — PASSED
- **API Integration Tests (`tests/api/test_api_flows.py`)**:
  - `test_health_and_unauth_guards` — PASSED
  - `test_full_citizen_to_admin_to_public_map_flow` — PASSED *(SQLite in-memory DB + mocked storage/detector overrides)*
  - `test_severity_provenance_and_detection_log_ownership_enforced` — PASSED
  - `test_seven_categories_area_search_proximity_and_batch_signing` — PASSED
  - `test_unexpected_exception_returns_cors_and_safe_error` — PASSED
  - `test_pre_003_database_without_area_name_column_still_works` — PASSED
  - `test_admin_lifecycle_audit_history_and_resolution_evidence` — PASSED
  - `test_priority3_intelligence_and_notifications_flow` — PASSED
  - `test_duplicate_check_hides_pending_details_and_scrubs_pii` — PASSED
  - `test_public_stats_excludes_pending_and_rejected_and_public_detail_works` — PASSED
  - `test_reopen_clears_resolution_evidence_and_cleans_orphans` — PASSED
  - `test_optional_user_propagates_auth_config_error_and_safe_validation_422` — PASSED
  - `test_production_disables_openapi_docs` — PASSED

---

## 2. Real-Image 10-Image ONNX Smoke Validation (`scripts/smoke_test_model.py`)

Model: `peterhdd/pothole-detection-yolov8@best.onnx` (`yolov8s-pothole`, `conf=0.40`, `iou=0.45`).  
*(Disclosure: 10 images constitute a functional smoke check only, NOT a statistical accuracy benchmark.)*

| Image | Group | Size | Detections | Max Conf (`>=0.40`) | CPU Time (ms) | Heuristic Severity |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `pothole_1.jpg` | pothole | 640×640 | 0 | 0.0000 | 1209 | - |
| `pothole_2.jpg` | pothole | 640×640 | 3 | 0.7702 | 1288 | high |
| `pothole_3.jpg` | pothole | 640×640 | 2 | 0.7261 | 1524 | medium |
| `pothole_4.jpg` | pothole | 640×640 | 1 | 0.4492 | 1448 | high |
| `pothole_5.jpg` | pothole | 640×640 | 3 | 0.6700 | 1416 | medium |
| `clean_street_1.jpg` | non_pothole | 810×1080 | 0 | 0.0000 | 1464 | - |
| `clean_street_2.jpg` | non_pothole | 1280×720 | 0 | 0.0000 | 1466 | - |
| `clean_road_3.jpg` | non_pothole | 640×480 | 0 | 0.0000 | 1329 | - |
| `clean_road_4.jpg` | non_pothole | 868×600 | 0 | 0.0000 | 1461 | - |
| `clean_road_5.jpg` | non_pothole | 512×384 | 0 | 0.0000 | 1466 | - |

### Why We Switched Default Model From `vinothvikas1987` to `peterhdd`
When tested on the same 5 `keremberke/pothole-segmentation` test photos (`pothole_1..5.jpg`), `vinothvikas1987/pothole-detection-yolov8` (trained on wide-angle RDD2022 dashcam/drone imagery) returned `0` `Pothole` detections on all 5 close-up images (`max_conf <= 0.0027`), whereas `peterhdd/pothole-detection-yolov8` detected 4 of 5 real potholes cleanly (`0.4492–0.7702`) with `0` false positives across all 5 outdoor non-pothole test images.

---

## 3. Pending Live Production Checks (Require User Supabase & Render/Vercel Accounts)

- Executing `backend/sql/001_schema_and_rls.sql` against live Supabase project.
- Testing live Render Free deployment (`GET /health`, `GET /ready`, deployed CPU inference latency, and peak RSS memory on Render's `0.1 CPU / 512 MB` container).
- Verifying live Vercel frontend -> Render backend CORS & end-to-end Supabase Auth + Storage flow.
