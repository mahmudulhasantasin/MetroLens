# CivicEye AI — Project Overview

## 1. Problem Statement

Municipalities and urban citizens lack a fast, verifiable, and structured way to document and triage everyday road hazards such as potholes, open waterlogging, and roadside garbage accumulation. Traditional reporting channels often suffer from:
- **Unstructured submissions**: Blurry or irrelevant photos submitted without standardized metadata or location accuracy.
- **High triage overhead**: Manual review of every raw submission slows down civic response teams.
- **Low transparency**: Citizens rarely receive clear status visibility after submitting a complaint, and the public has no reliable map of verified road hazards.

## 2. Proposed Solution

**CivicEye AI** is a web-based civic infrastructure monitoring and road hazard reporting platform designed as a modular monolith for a solo developer within a 48-hour hackathon window.

The platform pairs:
1. **AI-assisted pothole pre-screening**: Citizens upload a road photograph; a FastAPI backend runs server-side ONNX Runtime object detection to identify potential potholes, returning bounding boxes and confidence scores.
2. **Human-in-the-loop confirmation**: Citizens explicitly confirm or reject the AI detection before submitting, attach GPS or map-selected coordinates, and provide a description. Non-pothole hazards (`garbage`, `waterlogging`, `other`) can also be reported manually without claiming AI detection.
3. **Verified public hazard map**: An interactive Leaflet + OpenStreetMap view shows only **admin-verified or resolved** issues, protecting reporter privacy while informing the public.
4. **Admin review & analytics dashboard**: Authorized administrators inspect evidence (via short-lived signed storage URLs), transition report statuses (`pending` → `under_review` → `verified` → `resolved` / `rejected`), and view analytics derived strictly from live database records.

## 3. Target Users

| User Role | Needs & Goals |
| :--- | :--- |
| **Citizens / Commuters** | Quickly document potholes or road hazards with photos and exact map pins, see AI detection feedback, and track report progress. |
| **Civic Administrators / Moderators** | Filter incoming reports, inspect submitted images and AI metadata, verify real hazards, reject invalid submissions, and monitor real reporting metrics. |
| **Public Visitors** | Browse an interactive map of verified and resolved road hazards without needing an account or seeing private reporter details. |

## 4. Core Value Proposition

- **Honest AI + Human Verification**: Clearly separates *AI-detected* fields, *user-provided* fields, and *admin-verified* fields.
- **Zero Privileged Logic in the Browser**: FastAPI owns image validation, ONNX inference, state transitions, and storage access control.
- **Privacy by Default**: Public visitors never see reporter identities, private storage paths, or unverified submissions.

## 5. MVP Scope (48-Hour Hackathon)

### Included in MVP (P0 & P1)
- Email/password authentication via Supabase Auth (with JWT verification in FastAPI).
- Citizen report submission with image upload, server-side AI pothole detection, bounding-box visualization, user confirmation/rejection, GPS or Leaflet map pin selection, and heuristic severity estimation.
- Support for manually reported `garbage`, `waterlogging`, and `other` issues (explicitly marked as non-AI).
- Citizen dashboard & "My Reports" tracking with live status updates.
- Public interactive Leaflet/OpenStreetMap hazard map showing verified and resolved reports only.
- Admin dashboard for report review, evidence preview, status transitions, and database-backed analytics.
- Production deployment (Vercel frontend + containerized FastAPI backend + Supabase).
- Comprehensive documentation, reproducible repo, and demo video.

### Out of Scope (P2 / Post-Hackathon)
- Training custom detection models from scratch.
- AI detection for garbage, waterlogging, cracks, or multi-class road defects.
- Native iOS/Android mobile apps.
- Official municipal/government API integrations, automated dispatch, or SMS alerts.
- Multi-tenant city organizations or complex workflow automation.
- Microservices or distributed task queues.

## 6. Expected Impact & Hackathon Positioning

CivicEye AI demonstrates how lightweight, CPU-friendly ONNX object detection can reduce friction in citizen hazard reporting while maintaining strict engineering discipline: verifiable AI predictions, secure Row Level Security (RLS), transparent limitations, and a genuinely deployed end-to-end product.
