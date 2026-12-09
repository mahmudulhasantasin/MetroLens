# MetroLens — Project Structure

## 1. Repository Layout

```text
civicProject/
├── AGENTS.md                         # Project working rules & architecture context
├── LICENSE                           # GNU AGPL-3.0 license for MetroLens code
├── THIRD_PARTY_NOTICES.md            # Third-party model, dataset, and OSM notices
├── README.md                         # Project introduction, setup, and attribution
├── PRODUCT.md                        # Product truth: users, flows, honest claims
├── DESIGN.md                         # Design system authority: "The Urban Record"
├── .impeccable/design.json           # Machine-readable tokens & component gallery
├── render.yaml                       # Render Free Web Service blueprint
├── .gitignore                        # Secret, artifact, build, and env exclusions
├── .context-engine/                  # Incremental project context metadata
│   ├── PROJECT_CONTEXT.md
│   ├── architecture.md
│   ├── project_map.md
│   ├── dependency_graph.json
│   └── metadata.json
├── docs/                             # Architecture, specs, and operational docs
│   ├── PROJECT_OVERVIEW.md
│   ├── REQUIREMENTS.md
│   ├── SYSTEM_ARCHITECTURE.md
│   ├── DATABASE_DESIGN.md
│   ├── API_SPECIFICATION.md
│   ├── AI_MODEL_STRATEGY.md
│   ├── SECURITY_AND_PRIVACY.md
│   ├── IMPLEMENTATION_ROADMAP.md
│   ├── TESTING_STRATEGY.md
│   ├── TESTING_RESULTS.md
│   ├── DEPLOYMENT_GUIDE.md
│   ├── DEVELOPMENT_SETUP.md
│   ├── TECHNICAL_VALIDATION.md
│   ├── FINAL_IMPLEMENTATION_READINESS.md
│   ├── PROJECT_STRUCTURE.md
│   └── DECISIONS.md
├── backend/                          # FastAPI modular monolith (to be implemented)
│   ├── .env.example
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── models/                       # Local ONNX artifact storage (gitignored binaries)
│   ├── sql/
│   │   └── 001_schema_and_rls.sql
│   ├── app/
│   │   ├── main.py                   # FastAPI entrypoint, lifespan, CORS, routers
│   │   ├── core/
│   │   │   ├── config.py             # Pydantic settings
│   │   │   ├── logging.py            # Structured JSON/key-value logger
│   │   │   ├── errors.py             # Domain exceptions & uniform handlers
│   │   │   ├── security.py           # Supabase JWKS/JWT verification & RBAC deps
│   │   │   └── rate_limit.py         # Request throttling
│   │   ├── db/
│   │   │   ├── session.py            # SQLAlchemy engine & session dependency
│   │   │   └── models.py             # ORM models (Profile, Report, DetectionLog)
│   │   ├── schemas/
│   │   │   ├── auth.py
│   │   │   ├── detection.py
│   │   │   ├── report.py
│   │   │   └── admin.py
│   │   ├── services/
│   │   │   ├── image_validator.py    # Magic bytes, MIME, size, dimensions, EXIF strip
│   │   │   ├── detection.py          # ONNX singleton, preprocess, decode, NMS
│   │   │   ├── storage.py            # Private Supabase Storage upload & signed URLs
│   │   │   ├── reports.py            # Report CRUD & public sanitization
│   │   │   └── admin.py              # Status state machine & SQL analytics
│   │   └── api/
│   │       └── v1/
│   │           ├── router.py
│   │           ├── health.py
│   │           ├── auth.py
│   │           ├── detection.py
│   │           ├── reports.py
│   │           └── admin.py
│   └── tests/
│       ├── unit/
│       ├── api/
│       └── ai/
└── frontend/                         # Next.js App Router (to be implemented)
    ├── .env.example
    ├── package.json
    ├── tsconfig.json
    └── src/
        ├── app/
        │   ├── page.tsx              # Landing page
        │   ├── login/page.tsx        # Login & registration
        │   ├── register/page.tsx     # Registration route (or unified auth view)
        │   ├── map/page.tsx          # Public Leaflet/OSM issue map
        │   ├── dashboard/page.tsx    # Citizen dashboard
        │   ├── report/new/page.tsx   # Report submission + AI detection + bbox overlay
        │   ├── reports/page.tsx      # My reports list
        │   ├── reports/[id]/page.tsx # Report details page
        │   └── admin/
        │       ├── page.tsx          # Admin analytics & overview
        │       └── reports/page.tsx  # Admin moderation queue
        ├── components/
        │   ├── ui/                   # Local primitives: Button, Card, Badge, Field, Dialog,
        │   │                         #   Toast, Skeleton, EmptyState, PageHeader, AuthGate
        │   ├── Navbar.tsx            # Masthead: nav, locale, theme, notifications
        │   ├── LeafletMap.tsx        # Public/report/picker maps + numbered record pins
        │   ├── BboxOverlay.tsx       # Heuristic bbox evidence plate
        │   ├── StatusBadges.tsx      # Status / category / severity / provenance chips
        │   ├── ReportTimeline.tsx    # Lifecycle history ledger
        │   ├── AdminShell.tsx        # Operations-desk navigation
        │   ├── AuthAside.tsx         # Field note beside the auth sheet
        │   └── AuthProvider.tsx, LocaleProvider.tsx, ThemeProvider.tsx
        ├── lib/
        │   ├── supabase/             # Browser & server Supabase anon clients
        │   ├── api-client.ts         # Typed FastAPI fetch wrapper (attaches JWT)
        │   ├── i18n/                 # English + Bangla dictionaries
        │   └── types.ts              # Shared TypeScript DTOs matching OpenAPI
        └── hooks/
```

## 2. Module Boundaries & Naming Conventions

- **API Routers (`backend/app/api/v1/`)**: HTTP parsing, dependency injection, status codes only; no raw SQL or ONNX logic.
- **Services (`backend/app/services/`)**: Business rules, state transitions, ONNX execution, Storage calls.
- **Schemas (`backend/app/schemas/`)**: Strict Pydantic v2 input/output contracts.
- **Frontend Client (`frontend/src/lib/api-client.ts`)**: Single typed entry point for all FastAPI calls; Leaflet map components loaded via `next/dynamic({ ssr: false })` to prevent SSR `window` errors.
- **Naming**: `snake_case` for Python modules/functions/DB columns; `PascalCase` for React components & Pydantic/SQLAlchemy classes; `kebab-case` for Next.js route folders.
