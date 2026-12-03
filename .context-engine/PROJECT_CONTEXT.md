# Project Context — CivicEye AI

- **Phase**: MVP Implemented & Locally Verified (Pending Live Supabase/Render/Vercel Credentials & Deploy)
- **License**: `AGPL-3.0` (`LICENSE` at root) with `THIRD_PARTY_NOTICES.md` attribution; third-party provenance discrepancies kept explicitly documented.
- **Architecture**: Modular Monolith (Next.js App Router on Vercel + FastAPI on Render Free + Supabase Postgres/Auth/Storage)
- **API Prefix**: `/api/v1` (plus `/health`, `/ready`, `/health/ready`)
- **Active AI Model**: `peterhdd/pothole-detection-yolov8` (`best.onnx`, YOLOv8s `640x640`, single-class `0: pothole`, `images [1,3,640,640]` -> `output0 [1,5,8400]`; 10-image smoke test: 4/5 potholes detected `0.449–0.770`, 0/5 false positives on outdoor non-pothole scenes, `1209–1524 ms` local CPU at `intra_op=1`). Switched from `vinothvikas1987` after `vinothvikas1987` scored `0/5` on citizen close-up potholes.
- **Render Free Hardening**: `512 MB` RAM, `0.1` CPU, `--workers 1`, `INFERENCE_MAX_CONCURRENCY=1`, `intra_op_num_threads=1`, `enable_mem_pattern=False`, in-memory image processing only (no local disk uploads), persistent images in Supabase Storage (`report-images`), 15-min idle cold-start handling.
- **Key Entities**: `profiles`, `reports`, `detection_logs` (includes `detections` JSONB + `report_id` link via `detection_log_id`).
