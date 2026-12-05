# MetroLens — Agent & Developer Working Instructions

## Project Summary
MetroLens is a civic infrastructure monitoring and road hazard reporting platform built as a modular monolith:
- **Frontend (`frontend/`)**: Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Leaflet + OpenStreetMap.
- **Backend (`backend/`)**: FastAPI, Pydantic v2, SQLAlchemy, ONNX Runtime (CPU), Supabase Python/Storage client.
- **Platform**: Supabase (PostgreSQL + RLS, Auth with JWKS/JWT, Private Storage bucket `report-images`).

## Non-Negotiable Rules
1. Never expose `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, or `SUPABASE_JWT_SECRET` in `frontend/` or `NEXT_PUBLIC_*` variables.
2. FastAPI owns business logic, image validation, ONNX inference, Storage uploads/signed URLs, and admin status transitions.
3. Public endpoints (`GET /api/v1/reports/public`, `GET /api/v1/reports/public/{id}`, `GET /api/v1/public/stats`) must return only `verified`, `in_progress`, or `resolved` reports (or aggregate counts) with zero reporter PII or private storage paths.
4. Clearly separate AI-detected data, user-provided data, and admin-verified data. Label bounding-box severity estimates as heuristic (`heuristic_bbox`), not AI severity predictions.
5. Never claim unverified model benchmarks, fake analytics, or unimplemented government integrations.
6. Keep `.context-engine/` and `docs/` synchronized as implementation evolves.

## Context & Navigation
- Architecture docs live in `docs/`.
- Incremental project context lives in `.context-engine/`.
- Check Serena MCP availability at session start; if unavailable, use targeted CLI/AST/file reads without modifying global configs unprompted.
