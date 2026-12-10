# Project Map - MetroLens

## Root
- `AGENTS.md` - Working rules and boundaries
- `README.md` - Project overview and documentation index
- `PRODUCT.md` - Product truth (schema 1): users, flows, and honest-claim boundaries
- `DESIGN.md` - Design-system authority: "The Urban Record" (tokens, type, rules, components)
- `.impeccable/design.json` - Machine-readable tokens, color/type metadata, component gallery
- `LICENSE`, `THIRD_PARTY_NOTICES.md` - AGPL-3.0 and third-party attribution
- `.gitignore` - Exclusions for secrets, `.venv`, `node_modules`, `.onnx` binaries

## Backend (`backend/`)
- `app/` - FastAPI modular monolith: `api/v1/`, `services/`, `schemas/`, `models/`, `core/`
- `sql/001`–`006` - PostgreSQL schema, RLS, and audit-hardening migrations
- `models/` - Local ONNX artifact storage (binaries gitignored)
- `scripts/seed_demo_reports.py` - Opt-in `[DEMO]` walkthrough rows (dry-run default, `--confirm` to write, `--clean` to remove); provisions demo citizen/moderator auth identities because `profiles.id` references `auth.users(id)`
- `.env.example`, `Dockerfile`, `requirements.txt`

## Frontend (`frontend/`)
- `src/app/` - Next.js App Router routes: `/`, `/map`, `/dashboard`, `/reports`, `/reports/[id]`, `/report/new`, `/login`, `/register`, `/auth/callback`, `/admin`, `/admin/reports`
- `src/app/globals.css` - Design tokens, editorial type, rules, stamps, Leaflet paper map, motion, print
- `src/components/ui/` - Local primitives: Button, Card, Badge, Field, Dialog, Toast, Skeleton, EmptyState, PageHeader, AuthGate
- `src/components/` - Navbar/masthead, SkipLink, LeafletMap, BboxOverlay, StatusBadges, ReportTimeline, AdminShell, AuthAside, GoogleAuthButton, ContributionsCard, providers
- `src/lib/` - Typed API client (incl. `getMyContributions`), i18n dictionaries (EN/BN), constants (categories, statuses, jurisdictions), types
- `.env.example` - Public Supabase URL/key and API base URL only

## Docs & Context
- `docs/` - Architecture, requirements, DB, API, AI strategy, security, structure, testing, deployment
- `.context-engine/` - Incremental context: `PROJECT_CONTEXT.md`, `architecture.md`, `project_map.md`, `metadata.json`
