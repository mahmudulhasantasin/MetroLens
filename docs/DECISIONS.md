# CivicEye AI — Architecture Decision Records (ADR)

## ADR-001: Modular Monolith Over Microservices
- **Date**: 2026-12-04
- **Decision**: Build a single FastAPI backend modular monolith paired with a Next.js frontend and Supabase managed services.
- **Context**: Solo developer, 48-hour hackathon timeline, moderate MVP load.
- **Alternatives**: Separate inference microservice + queue + API gateway.
- **Reason**: Eliminates inter-service serialization, extra deployments, and distributed debugging overhead while keeping clean module boundaries (`api/`, `services/`, `schemas/`, `db/`).
- **Trade-offs**: Inference shares CPU/RAM with API handlers, mitigated via an async concurrency semaphore and inference timeout.

## ADR-002: FastAPI Owns All Business Logic & Privileged Storage Operations
- **Date**: 2026-12-04
- **Decision**: Route AI inference, report mutations, Storage uploads, and admin actions through FastAPI rather than letting Next.js write directly to Supabase tables/Storage.
- **Context**: Client-direct Supabase mutations risk bypassed image validation, orphaned Storage objects, or improper state transitions.
- **Alternatives**: Next.js Server Actions + Supabase Storage direct client upload.
- **Reason**: Centralizes image magic-byte validation, EXIF stripping, UUID naming, state-machine validation, and signed URL issuance in one testable Python backend, with Supabase RLS as defense-in-depth.
- **Trade-offs**: Image uploads pass through FastAPI (capped at 5 MB per request).

## ADR-003: Asymmetric JWKS + Configurable JWT Verification
- **Date**: 2026-12-04
- **Decision**: Verify Supabase JWTs via `{SUPABASE_URL}/auth/v1/.well-known/jwks.json` (`ES256`/`RS256`), with optional `HS256` fallback only when explicitly configured.
- **Context**: Newer Supabase projects issue asymmetrically signed JWTs rather than relying solely on a static legacy HS256 secret.
- **Alternatives**: Hardcoding `HS256` with `SUPABASE_JWT_SECRET` or calling `/auth/v1/user` over HTTP on every request.
- **Reason**: Local cached JWKS verification avoids per-request Auth network round-trips and works cleanly with modern Supabase key rotation.
- **Trade-offs**: Requires network reachability to JWKS endpoint on cache refresh.

## ADR-004: Replacement of Blocked Primary Model With Verified YOLOv8s ONNX Model (AGPL-3.0 Open-Source)
- **Date**: 2026-12-04
- **Decision**: Replace `AMD-PAVS-AI/pothole-detection` (`HTTP 401`) with `vinothvikas1987/pothole-detection-yolov8` (`best.onnx`, class `3: Pothole`), release CivicEye AI open-source under **AGPL-3.0** with RDD2022 (`CC BY 4.0`) and Ultralytics attribution, and keep embedded ONNX metadata untouched. Keep `KovD3v/potHoles` (`MIT`) documented as the permissive-license alternative.
- **Context**: `vinothvikas1987/pothole-detection-yolov8` HF card tags `apache-2.0`, while embedded ONNX metadata (`Ultralytics 8.4.12`) states `AGPL-3.0`. Per Ultralytics licensing, fine-tuned weights and ONNX exports remain subject to AGPL-3.0.
- **Alternatives**: Using `KovD3v/potHoles` (`MIT`, slower `787 ms` CPU, no upstream mAP metrics) or purchasing an Ultralytics Enterprise license.
- **Reason**: For an open-source hackathon submission, publishing CivicEye AI under AGPL-3.0 cleanly satisfies Ultralytics' copyleft terms at `$0` while keeping the best-documented pothole detector (`mAP50=0.782`, `392–473 ms` CPU, `~162 MB` ORT RSS).
- **Trade-offs**: Repo must remain AGPL-3.0 unless swapped later for an MIT/Apache-2.0 model.

## ADR-005: Zero-Cost Backend Hosting on Render Free (512 MB / 0.1 CPU)
- **Date**: 2026-12-04
- **Decision**: Target **Render Web Service (Free Tier: 512 MB RAM, 0.1 CPU, no credit card)** with strict single-worker memory hardening (`--workers 1`, `INFERENCE_MAX_CONCURRENCY=1`, `intra_op_num_threads=1`, `enable_mem_pattern=False`), in-memory `BytesIO` image validation (zero local disk uploads), Supabase Storage (`report-images`) for persistence, and binding `0.0.0.0:$PORT`.
- **Context**: Official HF rules require `$9/mo` PRO for Docker Spaces; user selected Render Free as the initial `$0` backend target with explicit testing of deployed latency and memory before declaring deployment successful.
- **Alternatives**: Railway Free Trial (`$5` 30-day limit), Google Cloud Run (requires billing card).
- **Reason**: Truly `$0` with no credit card and clean native Python/Docker deployment, provided RAM stays safely under 512 MB (`~162 MB` measured ORT RSS) and cold starts (15-min idle spin-down) are handled gracefully in the UI.
- **Trade-offs**: `0.1 CPU` yields slower inference than local CPU and requires 15-min cold-start UX handling.

## ADR-006: Provenance Fields for AI vs. User vs. Admin Data
- **Date**: 2026-12-04
- **Decision**: Persist explicit provenance columns (`ai_detected`, `user_confirmed_ai`, `location_source`, `severity_source`) in `reports`.
- **Context**: Civic platforms must never conflate heuristic/AI guesses with human confirmation or official verification.
- **Alternatives**: Storing a single ambiguous `severity` or `is_pothole` boolean.
- **Reason**: Enforces transparency across APIs, UI badges, and admin triage.
- **Trade-offs**: Slightly richer DTO schemas, easily handled by Pydantic and TypeScript interfaces.

## ADR-007: Non-Serena Inspection Fallback & Python 3.14 Venv Strategy
- **Date**: 2026-12-04
- **Decision**: Proceed with planning using direct filesystem/CLI inspection and `.context-engine/` + `AGENTS.md`, document exact manual Windows Serena MCP setup in `docs/DEVELOPMENT_SETUP.md`, and use a project-local `backend/.venv` on Python `3.14.4` (with `python:3.12-slim` in `backend/Dockerfile`).
- **Context**: `uv`/`uvx` are not installed and `C:\Users\tasin\.gemini\config\mcp_config.json` is empty (`0` bytes). All backend PyPI dependencies have verified Python `3.14` (`cp314` / `abi3` / pure) wheels.
- **Alternatives**: Installing global tools/configs without permission or downgrading global Python.
- **Reason**: Preserves global machine state while ensuring reproducible local and container environments.
- **Trade-offs**: Semantic symbol indexing via Serena awaits user installation of `uv` and config activation.

## ADR-008: Server-Trusted `detection_log_id` Hydration on Report Submission
- **Date**: 2026-12-04
- **Decision**: Store server-computed `detections` (`jsonb`) on `detection_logs` and require `POST /api/v1/reports` to hydrate `ai_detected`, `ai_confidence`, and `bounding_boxes` from a user-owned `detection_log_id` rather than trusting client-submitted detection JSON.
- **Context**: Client-submitted JSON bounding boxes and confidence scores could otherwise be spoofed to fake AI verification.
- **Alternatives**: Trusting client `ai_detected`/`bounding_boxes` fields or forcing a second inference run during report submission.
- **Reason**: Guarantees AI-detected data integrity and links `detection_logs.report_id` without running inference twice.
- **Trade-offs**: Adds one `jsonb` column and ownership lookup on `detection_logs`.

## ADR-009: Empirical Model Switch to `peterhdd/pothole-detection-yolov8` After Real-Image Smoke Testing
- **Date**: 2026-12-04
- **Decision**: Switch default model artifact from `vinothvikas1987/pothole-detection-yolov8` (`TARGET_CLASS_ID=3`) to `peterhdd/pothole-detection-yolov8` (`best.onnx`, `TARGET_CLASS_ID=0`), keeping `vinothvikas1987` documented as an alternative configurable via env vars.
- **Context**: Real-image smoke testing on 5 citizen close-up pothole photos (`keremberke/pothole-segmentation` test split) showed `vinothvikas1987` (trained on wide dashcam/drone RDD2022 frames) detected `0/5` close-up potholes (`max_conf <= 0.0027`), whereas `peterhdd` detected `4/5` (`0.4492–0.7702`) with `0/5` false positives on 5 outdoor non-pothole scenes.
- **Alternatives**: Keeping `vinothvikas1987` despite `0/5` close-up recall, or switching to `KovD3v/potHoles` (high false-positive rate in testing).
- **Reason**: Citizen hazard uploads are predominantly close-up smartphone photos; `peterhdd` shares the same Ultralytics YOLOv8s ONNX contract (`images [1,3,640,640]` -> `output0 [1,5,8400]`) and same licensing profile (HF `apache-2.0` tag / embedded Ultralytics `8.4.7` `AGPL-3.0` metadata).
- **Trade-offs**: `peterhdd` omits an explicit numeric mAP table on its model card (plots only) and still missed 1/5 test potholes (`pothole_1.jpg`).
