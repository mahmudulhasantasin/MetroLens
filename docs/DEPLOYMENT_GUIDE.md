# MetroLens — Deployment Guide (Finalized)

## 1. Component Hosting Topology

| Component | Target Platform | Tier / Budget |
| :--- | :--- | :--- |
| **Frontend** | **Vercel** | Hobby (`$0`, Next.js App Router, automatic HTTPS) |
| **Database / Auth / Storage** | **Supabase** | Free Tier (`$0`, 500 MB Postgres + RLS, Auth, 1 GB Private Storage) |
| **Backend (FastAPI + ONNX)** | **Render Web Service** | **Render Free (`$0`, 512 MB RAM, 0.1 CPU)** |

---

## 2. Render Free Runtime Constraints & Hardening

- **Resource Limits**: `512 MB` RAM, `0.1` CPU, ephemeral filesystem, sleeps after `15 minutes` of inactivity (~`30–60s` cold start).
- **Mandatory Backend Configuration**:
  - Bind `0.0.0.0` and `${PORT:-8000}` (`uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1`).
  - **One Uvicorn worker (`--workers 1`)** and **`INFERENCE_MAX_CONCURRENCY=1`** to prevent concurrent RAM spikes past 512 MB.
  - **ONNX Runtime memory tuning**: `SessionOptions.intra_op_num_threads = 1`, `inter_op_num_threads = 1`, `enable_mem_pattern = False`.
  - **Zero local upload persistence**: Validate and preprocess uploaded images purely in memory (`io.BytesIO`), strip EXIF, and stream persistent images directly to **Supabase Storage** (`report-images` private bucket).
  - **Health Probes**: Expose `GET /health` (liveness), `GET /ready`, and `GET /health/ready` (DB + ONNX readiness).
  - **Cold-Start Handling**: Frontend displays a clear wake-up/loading message and retry option if Render Free is waking from 15-minute idle spin-down.
- **Deployment Gate**: Before declaring Render deployment successful, measure actual deployed `/ready`, inference latency, and memory behavior on the live Render instance (without exceeding free-tier limits or enabling paid services).

---

## 3. Environment Variables

### Frontend (`frontend/.env.example`)
```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_API_BASE_URL=
```

### Backend (`backend/.env.example`)
```env
APP_ENV=production
HOST=0.0.0.0
PORT=8000
LOG_LEVEL=INFO
DATABASE_URL=
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_JWKS_URL=
SUPABASE_JWT_SECRET=
SUPABASE_JWT_ALGORITHM=ES256
SUPABASE_STORAGE_BUCKET=report-images
CORS_ORIGINS=http://localhost:3000
DETECTION_PROVIDER=llm_with_onnx_fallback
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
GEMINI_TIMEOUT_SECONDS=25
MODEL_PATH=./models/pothole_yolov8s.onnx
MODEL_NAME=yolov8s-pothole
MODEL_VERSION=peterhdd/pothole-detection-yolov8@best.onnx
TARGET_CLASS_ID=0
CONFIDENCE_THRESHOLD=0.40
NMS_IOU_THRESHOLD=0.45
MAX_UPLOAD_SIZE_MB=5
INFERENCE_TIMEOUT_SECONDS=30
INFERENCE_MAX_CONCURRENCY=1
ORT_INTRA_OP_THREADS=1
```

---

## 4. Production CORS & Verification Checklist

1. Configure Render `CORS_ORIGINS` with the exact Vercel domain (e.g., `https://metrolens.vercel.app`, comma-separated if preview/local origins are also needed).
2. Set Vercel `NEXT_PUBLIC_API_BASE_URL` to the live `https://<service>.onrender.com` URL.
3. Verify `GET /health` and `GET /ready` return `200 OK`, and verify real pothole inference + report upload end-to-end on the deployed URL.
4. Confirm browser network/JS bundles contain zero `SUPABASE_SERVICE_ROLE_KEY` or `DATABASE_URL` values.
5. **Google sign-in (optional but enabled in the UI)**: In Supabase Dashboard → `Authentication → Providers → Google`, add a Google Cloud OAuth Client ID/Secret. Then add redirect URLs under `Authentication → URL Configuration`: `http://localhost:3000/auth/callback` and `https://<your-vercel-domain>/auth/callback`. The browser only receives `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`; the OAuth secret never reaches the frontend or FastAPI.
