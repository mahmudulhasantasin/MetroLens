# CivicEye AI

**AI-Powered Civic Infrastructure Monitoring & Road Hazard Reporting Platform**

CivicEye AI enables citizens to photograph road hazards, run server-side ONNX Runtime pothole detection with human-in-the-loop confirmation, pin exact GPS or map locations, and submit structured reports. Verified hazards appear on a privacy-preserving public Leaflet/OpenStreetMap map while administrators review evidence and track real reporting analytics.

## Key Capabilities

- **Citizen Portal**: Register/sign in via Supabase Auth, upload road photos, inspect AI bounding boxes & confidence scores, confirm/reject detections, attach GPS or manual map coordinates, and track report statuses.
- **Server-Side AI Inference**: FastAPI + ONNX Runtime CPU inference singleton (`--workers 1`, `INFERENCE_MAX_CONCURRENCY=1`) with strict in-memory image validation, NMS, coordinate unscaling, and heuristic bounding-box severity estimation (`heuristic_bbox`, clearly distinguished from AI/admin verification).
- **Privacy-Preserving Public Map**: Interactive Leaflet + OpenStreetMap view showing only `verified` and `resolved` reports with zero reporter PII or private storage URLs.
- **Admin Dashboard**: Role-protected moderation queue, short-lived signed Storage URLs for image evidence, validated status state transitions, and database-backed analytics.

## Deployment Architecture

- **Frontend**: Next.js (App Router, TypeScript, Tailwind CSS, shadcn/ui, Leaflet + OpenStreetMap) -> **Vercel**
- **Backend**: Python FastAPI, Pydantic v2, SQLAlchemy, ONNX Runtime -> **Render Web Service (Free Tier: 512 MB RAM, 0.1 CPU, 1 Uvicorn worker, `0.0.0.0:$PORT`)**
- **Data, Auth & Storage**: **Supabase** (PostgreSQL + RLS, Supabase Auth JWKS/JWT, Private `report-images` Storage bucket)

## License & Third-Party Attribution

- **CivicEye AI Source Code**: Licensed under the **GNU Affero General Public License v3.0 (AGPL-3.0)** — see [LICENSE](LICENSE).
- **Third-Party AI Model & Dataset Attribution**:
  - Pothole detection ONNX weights: [`peterhdd/pothole-detection-yolov8`](https://huggingface.co/peterhdd/pothole-detection-yolov8) (`best.onnx`, YOLOv8s `8.4.7`; trained on `Ryukijano/Pothole-detection-Yolov8`), with [`vinothvikas1987/pothole-detection-yolov8`](https://huggingface.co/vinothvikas1987/pothole-detection-yolov8) documented as a wide-angle RDD alternative. Note on unresolved third-party provenance: the upstream Hugging Face model cards declare `Apache-2.0`, while the embedded ONNX artifact metadata declares `AGPL-3.0 License (https://ultralytics.com/license)` and no standalone `LICENSE` file is included in those repositories. CivicEye AI's AGPL-3.0 license covers CivicEye AI's own code and does not claim to override or relicense third-party assets. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
  - Training dataset attribution: **RDD2022** (*Arya et al., "RDD2022: A multi-national image dataset for automatic Road Damage Detection", arXiv:2209.08538*), distributed under **CC BY 4.0** / **CC BY-SA 4.0**.
  - Map data attribution: **OpenStreetMap** contributors & **Leaflet**.

## Documentation Index

- [Project Overview](docs/PROJECT_OVERVIEW.md)
- [Requirements](docs/REQUIREMENTS.md)
- [System Architecture](docs/SYSTEM_ARCHITECTURE.md)
- [Database Design](docs/DATABASE_DESIGN.md)
- [API Specification](docs/API_SPECIFICATION.md)
- [AI Model Strategy](docs/AI_MODEL_STRATEGY.md)
- [Security & Privacy](docs/SECURITY_AND_PRIVACY.md)
- [48-Hour Implementation Roadmap](docs/IMPLEMENTATION_ROADMAP.md)
- [Testing Strategy](docs/TESTING_STRATEGY.md)
- [Deployment Guide](docs/DEPLOYMENT_GUIDE.md)
- [Development & Serena MCP Setup](docs/DEVELOPMENT_SETUP.md)
- [Technical Validation Report](docs/TECHNICAL_VALIDATION.md)
- [Final Implementation Readiness](docs/FINAL_IMPLEMENTATION_READINESS.md)
- [Project Structure](docs/PROJECT_STRUCTURE.md)
- [Architecture Decisions (ADRs)](docs/DECISIONS.md)

## Quick Start (Local Development)

See [docs/DEVELOPMENT_SETUP.md](docs/DEVELOPMENT_SETUP.md) and [docs/DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md) for environment templates (`backend/.env.example`, `frontend/.env.example`), Supabase SQL setup, and running tests.
