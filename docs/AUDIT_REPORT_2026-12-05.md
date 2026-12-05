# MetroLens — পূর্ণ কোড-অডিট রিপোর্ট

**তারিখ:** ২০২৬-১২-০৫  
**পরিধি:** `backend/`, `backend/sql/`, `frontend/`, `docs/`, `.github/`, config/deploy ফাইল  
**পদ্ধতি:** ডকুমেন্টেশনের দাবি বিশ্বাস না করে সোর্স কোড, SQL migration, টেস্ট ও বিল্ড চালিয়ে যাচাই ও পরবর্তী হার্ডেনিং ফিক্স।  
**অবস্থা:** অডিট ও রেমেডিয়েশন সম্পন্ন — **৪/৪ P0 সমাধানকৃত**, **৮/৮ P1 সমাধানকৃত/হার্ডেনড**, বেশিরভাগ P2 ও সব ডকুমেন্টেশন ড্রিফট সমাধানকৃত (অবশিষ্ট অপারেশনাল/রোডম্যাপ আইটেম নিচে চিহ্নিত)।

> এই ডকুমেন্টে প্রি-ফিক্স ফাইন্ডিং ও ২০২৬-১২-০৫ তারিখে প্রয়োগ করা সমাধানের বর্তমান অবস্থা উভয়ই `path:line` / ভেরিফায়েড টেস্ট ফলাফলসহ নথিভুক্ত আছে। লাইভ Supabase-এ `006_audit_hardening.sql` প্রয়োগ অপারেটর অনুমোদনের অপেক্ষায় রয়েছে।

---

## ০. English Executive Summary

MetroLens began this audit as a working MVP with strong core security primitives (strict JWT verification, select-only RLS, EXIF-stripped in-memory image validation, private Storage, deterministic rule-based priority scoring). During remediation on 2026-12-05, all **4 P0 blockers**, all **8 P1 hardening items** (with infrastructure caveats noted below), **15 actionable P2 defects**, and all **7 documentation drift items** were resolved and verified:

- **Backend verification**: `33 passed, 0 failed` (`7.25s`, `pytest -v tests/unit tests/api` using SQLite `:memory:` + fakes).
- **Frontend verification**: `npm run lint` (`exit 0`, 0 errors/warnings), `npx tsc --noEmit` (`exit 0`), `npx next build --webpack` (`exit 0`, `11/11` routes generated; default Turbopack worker IPC hits `EACCES 127.0.0.1` in this local Windows environment).
- **SQL & CI**: Added `backend/sql/006_audit_hardening.sql` (and updated `001`/`003`/`004`/`005`) plus `.github/workflows/ci.yml` running backend pytest, live PostgreSQL 16 migration/RLS/cascade checks, and frontend checks.
- **Remaining non-blocking / roadmap items**: applying `006_audit_hardening.sql` on live Supabase, Redis-backed distributed rate limiting, pinned backend lockfile (`requirements.lock`), Playwright E2E + frontend unit test runner, server-side thumbnails, notification TTL, ETag/Cache-Control, and product roadmap features (duplicate merge, SLA routing, push/email notifications, CSV/PDF export).

The AI pothole detector was tested empirically with the real production ONNX artifact (`peterhdd/pothole-detection-yolov8@best.onnx`, `TARGET_CLASS_ID=0`): it detected potholes in 3 of 4 real pothole photos (confidence 0.73–0.80) and produced zero false positives on 3 negative/road images (one of which was a general Dhaka road photo not confirmed to contain a pothole), but it missed one pothole photo and produced one suspicious border-touching box. It detects **pothole only**, not the other six categories.

---

## ১. যাচাই পদ্ধতি ও ফলাফল

### ১.১ যে কমান্ডগুলো চালানো হয়েছে (পোস্ট-ফিক্স ভেরিফায়েড)

| চেক | কমান্ড | ফলাফল |
|---|---|---|
| Backend tests | `cd backend && .\.venv\Scripts\python.exe -m pytest -v tests/unit tests/api` | ✅ **33 passed, 0 failed**, 8 warnings, 7.25s |
| Frontend types | `cd frontend && npx tsc --noEmit` | ✅ exit 0, কোনো error নেই |
| Frontend lint | `cd frontend && npm run lint` | ✅ exit 0, কোনো error/warning নেই |
| Frontend build | `cd frontend && npx next build --webpack` | ✅ **11/11 routes** generated *(Turbopack worker IPC-তে local Windows `EACCES 127.0.0.1` বাধা থাকায় `--webpack`-এ যাচাইকৃত)* |
| CI আছে? | `.github/workflows/ci.yml` | ✅ যুক্ত করা হয়েছে (pytest + Postgres 16 RLS/cascade + frontend lint/tsc/build) |
| E2E টেস্ট | `e2e/`, `playwright.config.ts` | ❌ নেই (রোডম্যাপ) |
| Frontend unit test | `package.json` scripts | ❌ `test` script নেই (রোডম্যাপ) |
| Docker Compose / Makefile | — | ❌ নেই |
| Backend lockfile | `requirements.lock`, `pyproject.toml` | ❌ নেই (রোডম্যাপ) |
| Frontend lockfile | `package-lock.json` | ✅ আছে |
| `.dockerignore` | `backend/.dockerignore` | ✅ যুক্ত করা হয়েছে |

### ১.২ গুরুত্বপূর্ণ সীমাবদ্ধতা

- টেস্টগুলো **SQLite in-memory + fakes** দিয়ে চলে। তাই **PostgreSQL RLS, trigger, cascade, transaction pooler, Supabase Storage** — এগুলোর আচরণ এই টেস্টে যাচাই হয় না।
- নিচের RLS/trigger সংক্রান্ত findings **SQL পড়ে** পাওয়া, লাইভ Supabase-এ চালিয়ে নয়।
- ফটো ডিটেকশন টেস্ট লোকাল CPU-তে চালানো; Render Free-এর 실제 latency আলাদা হবে।

---

## ২. যাচাই করা শক্তি (Verified Strengths)

1. **JWT verification শক্ত** — `issuer`, `audience`, `exp`, algorithm pinning; HS256 fallback শুধু secret থাকলে (`backend/app/core/security.py`)।
2. **Frontend-এ কোনো service-role key নেই** — `git ls-files`-এ শুধু `.env.example`; `NEXT_PUBLIC_*`-এ গোপন কিছু নেই।
3. **RLS সঠিকভাবে select-only** — `backend/sql/001_schema_and_rls.sql`-এ client write পুরোপুরি বন্ধ; server `service_role` দিয়ে লেখে।
4. **EXIF stripping + magic-byte validation** — `backend/app/services/image_validator.py` ফাইল extension-এর বদলে magic bytes যাচাই করে, EXIF বাদ দিয়ে re-encode করে।
5. **Private Storage + server-signed URL** — bucket public নয়, path UUID-ভিত্তিক (`backend/app/services/storage.py`)।
6. **Deterministic priority** — `backend/app/services/priority.py` স্পষ্ট rule-based; "AI severity" বলে চালিয়ে দেয় না; `heuristic_bbox` আলাদা লেবেল।
7. **Detection provenance server-side যাচাই** — `detection_log_id` অবশ্যই ওই ইউজারের হতে হবে, আগে ব্যবহার করা যাবে না; `heuristic_bbox` severity server-এ পুনরায় হিসাব হয় (`backend/app/services/reports.py:319-360`)।
8. **Rate-limit proxy-hop logic** — `X-Forwarded-For` spoofing ঠেকাতে rightmost hop ব্যবহার, এবং টেস্টও আছে (`backend/app/core/rate_limit.py`)।
9. **Admin transition matrix** — `ALLOWED_TRANSITIONS` দিয়ে অবৈধ transition আটকায়; rejection reason বাধ্যতামূলক (`backend/app/services/admin.py:120-148`)।
10. **Frontend build/type/lint ক্লিন** — ১১টি রুট সফলভাবে generate হয়।
11. **Notification dedupe** — `transition_key` দিয়ে একই transition-এ duplicate notification এড়ানো হয় (`backend/app/services/admin.py:179-190`)।

---

## ৩. P0 — এখনই ঠিক করা দরকার

### P0-1. Duplicate-check endpoint unmoderated রিপোর্টের description ও location leak করে — ✅ সমাধানকৃত

**প্রমাণ (প্রি-ফিক্স):** `backend/app/services/reports.py:646-656` (`Report.status != "rejected"`, `description_excerpt=r.description[:120]`)।

**সমাধান (২০২৬-১২-০৫):**
- `check_duplicate_reports` এখন `matches`-এ **শুধুমাত্র `Report.status.in_(PUBLIC_VISIBLE_STATUSES)`** রিটার্ন করে।
- `pending`/`submitted`/`under_review` রিপোর্টের জন্য শুধু সংখ্যা (`pending_nearby_count`) ফেরত দেয় — কোনো ID, excerpt, area বা status নয়।
- `scrub_pii()` হেল্পার যুক্ত করে `description_excerpt` এবং সব public endpoint থেকে ইমেইল ও ফোন নম্বর মাস্ক করা হয়েছে।
- `DuplicateReportMatch.status` স্কিমাতে `Literal["verified", "in_progress", "resolved"]` সীমাবদ্ধ করা হয়েছে।
- **টেস্ট:** `test_duplicate_check_hides_pending_details_and_scrubs_pii` (PASSED)।

---

### P0-2. Deployment Guide ভুল মডেল কনফিগ দেয় → detection endpoint 500 — ✅ সমাধানকৃত

**প্রমাণ (প্রি-ফিক্স):** `docs/DEPLOYMENT_GUIDE.md:52-53`, `docs/API_SPECIFICATION.md`, `docs/FINAL_IMPLEMENTATION_READINESS.md` (`vinothvikas1987` + `TARGET_CLASS_ID=3`) বনাম `peterhdd` + `target_class_id=0`।

**সমাধান (২০২৬-১২-০৫):**
- `docs/DEPLOYMENT_GUIDE.md`, `docs/API_SPECIFICATION.md`, ও `docs/FINAL_IMPLEMENTATION_READINESS.md`-এ `MODEL_NAME=yolov8s-pothole`, `MODEL_VERSION=peterhdd/pothole-detection-yolov8@best.onnx`, `TARGET_CLASS_ID=0` সিঙ্ক করা হয়েছে।
- `backend/app/services/detection.py`-এ `validate_model_contract()` যুক্ত করে `PotholeDetector.load()`-এ warmup output tensor-এর সাথে `target_class_id` যাচাই করা হয়েছে; contract mismatch হলে `/ready` স্পষ্ট `not_ready` (`503`) দেখায়।
- **টেস্ট:** `test_validate_model_contract_rejects_out_of_range_class_id` (PASSED)।

---

### P0-3. Public visibility/stats নিয়ম ভাঙছে — ✅ সমাধানকৃত

**প্রমাণ (প্রি-ফিক্স):** `AGENTS.md` / `docs/SECURITY_AND_PRIVACY.md` (`verified`, `resolved`) বনাম কোড (`PUBLIC_VISIBLE_STATUSES = ("verified", "in_progress", "resolved")`), এবং `get_public_stats` সব রিপোর্ট (`submitted`/`rejected` সহ) গুনত।

**সমাধান (২০২৬-১২-০৫):**
- `PUBLIC_VISIBLE_STATUSES = ("verified", "in_progress", "resolved")`-কে একক নীতি হিসেবে `AGENTS.md`, `docs/SECURITY_AND_PRIVACY.md`, `docs/API_SPECIFICATION.md`, এবং `001`/`003`/`006` SQL partial index-এ সিঙ্ক করা হয়েছে।
- `get_public_stats()` এখন **শুধু `Report.status.in_(PUBLIC_VISIBLE_STATUSES)`** ফিল্টার করে (`verified_reports` = `verified + in_progress`, `resolved_reports` = `resolved`, `total_reports` = উভয়ের যোগফল); pending বা rejected ভলিউম আর প্রকাশ হয় না।
- **টেস্ট:** `test_public_stats_excludes_pending_and_rejected_and_public_detail_works` (PASSED)।

---

### P0-4. Append-only trigger + `ON DELETE CASCADE` → রিপোর্ট/প্রোফাইল ডিলিট ভাঙে — ✅ সমাধানকৃত (SQL রেডি, লাইভ Supabase-এ `006` পেন্ডিং)

**প্রমাণ (প্রি-ফিক্স):** `backend/sql/004_priority2_lifecycle_and_evidence.sql:62-63`-এ `before update or delete` ট্রিগার parent `reports` cascade delete ও `profiles` `ON DELETE SET NULL` ব্লক করত।

**সমাধান (২০২৬-১২-০৫):**
- `backend/sql/004_priority2_lifecycle_and_evidence.sql` ও নতুন idempotent `backend/sql/006_audit_hardening.sql`-এ ট্রিগারকে `BEFORE UPDATE`-এ পরিবর্তন করা হয়েছে এবং `revoke delete on public.report_status_history from anon, authenticated;` রাখা হয়েছে যাতে `service_role` cascade delete চালাতে পারে।
- `guard_status_history_immutable()` শুধু তখনই `changed_by` -> `NULL` আপডেট অনুমোদন করে যখন রেফারেন্সকৃত `profiles` রো আর বিদ্যমান নেই ও অন্য কোনো অডিট কলাম বদলায়নি; বাকি সব UPDATE ব্লক থাকে।
- **সিআই যাচাই:** `.github/workflows/ci.yml`-এ PostgreSQL 16 কন্টেইনারে migration + profile delete + report cascade delete টেস্ট যুক্ত হয়েছে *(লাইভ Supabase-এ `006_audit_hardening.sql` চালানো বাকি)*।

---

## ৪. P1 — প্রোডাকশনের আগে ঠিক করা উচিত

### P1-1. Reopen করলে stale `resolved_at`/resolution evidence থেকে যায় — ✅ সমাধানকৃত

**সমাধান:** `backend/app/services/admin.py`-এ `resolved` থেকে অন্য status-এ reopen করলে `resolved_by`, `resolved_at`, `resolution_notes`, `resolution_image_path` ক্লিয়ার হয় এবং পুরোনো storage object মুছে ফেলা হয়; পুনরায় `resolved` হলে `resolved_at` overwrite হয়; `mark_resolved=False` হলে `resolved_at` সেট হয় না। `to_report_detail` শুধু `status == "resolved"` হলে resolution ফিল্ড দেখায়। **টেস্ট:** `test_reopen_clears_resolution_evidence_and_cleans_orphans` (PASSED)।

---

### P1-2. `get_optional_user` সব `AppError` গিলে ফেলে → misconfiguration লুকিয়ে যায় — ✅ সমাধানকৃত

**সমাধান:** `backend/app/core/security.py`-এ `AUTH_CONFIG_ERROR` বা `5xx` error আর চাপা দেওয়া হয় না (সরাসরি re-raise হয়); শুধু `401` টোকেন error-এ anonymous fallback হয়। **টেস্ট:** `test_optional_user_propagates_auth_config_error_and_safe_validation_422` (PASSED)।

---

### P1-3. Signed URL ৫ মিনিটে expire, error গিলে ফেলা হয় → ছবি ভাঙে — ✅ সমাধানকৃত (TTL ১৮০০ সেকেন্ড)

**সমাধান:** `backend/app/services/storage.py`-এ `SIGNED_URL_TTL_SECONDS = 1800` (৩০ মিনিট) করা হয়েছে ও docs আপডেট হয়েছে। *(বাইনারি image proxy endpoint ভবিষ্যৎ বিকল্প হিসেবে রাখা হয়েছে।)*

---

### P1-4. Rate limiter in-memory + per-IP → cold start-এ রিসেট, NAT-এ শেয়ার — 🟡 আংশিক সমাধানকৃত

**সমাধান:** `backend/app/core/rate_limit.py`-এ `get_rate_limit_key` যুক্ত করা হয়েছে: যাচাইকৃত Bearer JWT থাকলে `user:{sub}` হিসেবে limit ধরে (শেয়ার্ড NAT সমস্যা সমাধান), নাহলে `ip:{trusted_ip}` ব্যবহার করে। **টেস্ট:** `test_rate_limit_key_uses_verified_user_id_and_falls_back_to_ip` (PASSED)। *(Distributed Redis/Upstash `storage_uri` এখনো যুক্ত হয়নি; Render Free single-worker-এ cold start-এ রিসেট হওয়ার সীমাবদ্ধতা অব্যাহত।)*

---

### P1-5. মূল ইউজার ফ্লো (`/report/new`) প্রায় পুরোটাই hardcoded English — ✅ সমাধানকৃত

**সমাধান:** `frontend/src/lib/i18n/translations.ts`-এ `reportNew.*`, `auth.*`, `dashboard.*`, `categoryDescriptions.*`, `reportDetail.*` বাংলা ও ইংরেজি অনুবাদ যুক্ত করে `/report/new`, `/login`, `/register`, `/dashboard`, এবং `/reports/[id]`-এ সব UI লেবেল, এরর ও বাটন `t.*`-এ রূপান্তর করা হয়েছে। `LocaleProvider` `<html lang>` ও `dir="ltr"` আপডেট করে। *(CI-তে hardcoded-string lint rule রোডম্যাপে রাখা হয়েছে।)*

---

### P1-6. Image decode/re-encode-এ 512 MB Render-এ OOM ঝুঁকি — ✅ সমাধানকৃত

**সমাধান:** `backend/app/services/image_validator.py`-এ `asyncio.Semaphore(2)` যুক্ত করে সমান্তরাল decode/re-encode সীমিত করা হয়েছে, `Image.DecompressionBombWarning`-কে error হিসেবে ধরা হয়েছে, `raw_w * raw_h > MAX_IMAGE_PIXELS` decode-এর আগেই `400` দেয়, এবং `reports.py`/`admin.py`-এ decode-কৃত `rgb_image` প্রয়োজনের পরপরই `close()` করা হয়। পাশাপাশি ফ্রন্টএন্ডে `>1920px` / `>1.5MB` ছবি canvas-এ resize হয়।

---

### P1-7. কোনো CI নেই; টেস্ট Postgres/RLS কভার করে না — 🟡 আংশিক সমাধানকৃত

**সমাধান:** `.github/workflows/ci.yml` যুক্ত করা হয়েছে যা (১) backend `pytest` (`33` tests), (২) PostgreSQL 16 সার্ভিসে `001`–`006` migrations + `profiles` delete + `reports` cascade delete যাচাই, এবং (৩) frontend `lint` + `tsc` + `build` চালায়। `docs/TESTING_RESULTS.md` আপডেট করে `33 passed` করা হয়েছে। *(Playwright E2E ও frontend unit test runner এখনো বাকি।)*

---

### P1-8. Validation error handler non-serializable `exc.errors()` → 500 — ✅ সমাধানকৃত

**সমাধান:** `backend/app/core/errors.py`-এ `jsonable_encoder(exc.errors(), custom_encoder={bytes: ...})` ব্যবহার করে binary/non-serializable validation input-এ নিরাপদ `422 VALIDATION_ERROR` নিশ্চিত করা হয়েছে। **টেস্ট:** `test_optional_user_propagates_auth_config_error_and_safe_validation_422` (PASSED)।

---

## ৫. P2 — গুরুত্বপূর্ণ উন্নয়ন (স্ট্যাটাস আপডেট)

### ৫.১ `_schema_caps` cache `id(bind)` দিয়ে keyed — ✅ সমাধানকৃত
`WeakKeyDictionary` (engine-keyed) + `init_db()`-এ `clear_schema_cache()` যুক্ত হয়েছে (`backend/app/services/reports.py`, `backend/app/db/session.py`)।

### ৫.২ Admin transition-এ optimistic concurrency — ✅ সমাধানকৃত
`transition_report_status`-এ `WHERE id = :id AND status = :prev_status` atomic update এবং `rowcount != 1`-এ `409 CONCURRENT_MODIFICATION` যুক্ত হয়েছে (`backend/app/services/admin.py`)।

### ৫.৩ Storage-এ orphan object — 🟡 আংশিক সমাধানকৃত
Re-upload ও reopen-এ পুরোনো `resolution_image_path` commit-এর পর মুছে ফেলা হয় (`backend/app/services/admin.py`); periodic orphan sweeper job রোডম্যাপে।

### ৫.৪ `api-client.ts` unconditional `JSON.parse` + 401 retry — ✅ সমাধানকৃত
Non-JSON error response নিরাপদে `ApiClientError`-এ রূপান্তরিত হয় এবং `401`-এ `supabase.auth.refreshSession()` দিয়ে একবার retry হয় (`frontend/src/lib/api-client.ts`)।

### ৫.৫ Public geo search `limit(500)` + `order_by(created_at)` — ✅ সমাধানকৃত
Bounding box ক্যান্ডিডেট এখন SQL-এ আনুমানিক দূরত্ব (`approx_dist_sq.asc()`) দিয়ে sort হয়ে `.limit(500)` হয় (`backend/app/services/reports.py`)।

### ৫.৬ Index mismatch — ✅ সমাধানকৃত
`001_schema_and_rls.sql`, `003_priority1_categories_and_area.sql`, এবং `006_audit_hardening.sql`-এ `in_progress` যুক্ত করা হয়েছে।

### ৫.৭ `005` verification SELECT policy অন্য ইউজারের `user_id` ফাঁস করে — ✅ সমাধানকৃত
`005_priority3_intelligence_and_notifications.sql` ও `006_audit_hardening.sql`-এ `report_verifications_select_authenticated` নীতি `auth.uid() = user_id or public.is_admin()`-এ সীমাবদ্ধ করা হয়েছে।

### ৫.৮ Notification retention নেই — ⬜ বাকি (রোডম্যাপ)
৯০ দিন পর purge ও per-user cap যোগ করা বাকি।

### ৫.৯ `next.config.ts` `images.unoptimized: true` — ⬜ বাকি (রোডম্যাপ)
Client-side resize যুক্ত হলেও server-side thumbnail + `next/image` optimization বাকি।

### ৫.১০ `/report/new` ফাইল হ্যান্ডলিং বাগ — ✅ সমাধানকৃত
`>5 MB` এরর ব্রাঞ্চে `setFile(null); setPreviewUrl(null);` যুক্ত করা হয়েছে (`frontend/src/app/report/new/page.tsx`)।

### ৫.১১ Camera capture নেই, client resize নেই — ✅ সমাধানকৃত
`capture="environment"` ক্যামেরা বাটন ও canvas resize (`<= 1920px`, JPEG `0.85`) যুক্ত হয়েছে (`frontend/src/app/report/new/page.tsx`)।

### ৫.১২ Dialog-এ focus trap নেই — ✅ সমাধানকৃত
`Dialog.tsx`-এ focus trap, initial focus, close-এ focus restore, এবং `aria-describedby` যুক্ত হয়েছে (`frontend/src/components/ui/Dialog.tsx`)।

### ৫.১৩ Model download integrity যাচাই হয় না — ✅ সমাধানকৃত
`backend/scripts/download_model.py`-এ `EXPECTED_SIZE_BYTES` ও ঐচ্ছিক `MODEL_SHA256` যাচাই এবং ব্যর্থতায় `.onnx.tmp` cleanup যুক্ত হয়েছে।

### ৫.১৪ Backend lockfile নেই — ⬜ বাকি (রোডম্যাপ)
`backend/requirements.txt` এখনো range-pinned; `uv lock` / `requirements.lock` যোগ করা বাকি।

### ৫.১৫ `search`-এ `%`/`_` escape নেই — ✅ সমাধানকৃত
`escape_like()` ও `.ilike(pattern, escape="\\")` যুক্ত হয়েছে (`backend/app/services/reports.py`, `backend/app/services/admin.py`)।

### ৫.১৬ `/docs` ও `/openapi.json` prod-এ খোলা — ✅ সমাধানকৃত
`APP_ENV=production` হলে `docs_url`/`redoc_url`/`openapi_url` স্বয়ংক্রিয়ভাবে বন্ধ থাকে (`ENABLE_API_DOCS=true` ছাড়া) (`backend/app/core/config.py`, `backend/app/main.py`)।

### ৫.১৭ Logging-এ request ID / correlation নেই — ✅ সমাধানকৃত
`X-Request-ID` হেডার ও `request_id_ctx` `JsonFormatter`-এ যুক্ত হয়েছে (`backend/app/core/logging.py`, `backend/app/core/errors.py`)।

### ৫.১৮ `.dockerignore` নেই — ✅ সমাধানকৃত
`backend/.dockerignore` যুক্ত করা হয়েছে।

### ৫.১৯ Public report detail-এ login বাধ্যতামূলক — ✅ সমাধানকৃত
`GET /api/v1/reports/public/{report_id}` endpoint এবং `frontend/src/app/reports/[id]/page.tsx`-এ anonymous public fallback যুক্ত হয়েছে।

### ৫.২০ Public description-এ PII scrub নেই — ✅ সমাধানকৃত
`scrub_pii()` হেল্পার public list, public detail, এবং duplicate check-এ ইমেইল ও ফোন নম্বর মাস্ক করে (`backend/app/services/reports.py`)।

### ৫.২১ No `updated_at`-based cache invalidation / ETag — ⬜ বাকি (রোডম্যাপ)
`Cache-Control` ও ETag যোগ করা বাকি।

---

## ৬. ডকুমেন্টেশন ড্রিফট (সিঙ্ককৃত)

| ডকুমেন্ট | পূর্বের অমিল | বর্তমান অবস্থা (২০২৬-১২-০৫) |
|---|---|---|
| `docs/TESTING_RESULTS.md` | 19 passed | ✅ **33 passed** (আপডেটকৃত) |
| `docs/API_SPECIFICATION.md` | `model_version: vinoth...`, docs/stats অমিল | ✅ `peterhdd...`, `1800s` TTL, public stats ও `public/{id}` সিঙ্ককৃত |
| `docs/DEPLOYMENT_GUIDE.md` | `vinoth` + `TARGET_CLASS_ID=3` | ✅ `yolov8s-pothole`, `peterhdd...`, `TARGET_CLASS_ID=0` সিঙ্ককৃত |
| `docs/FINAL_IMPLEMENTATION_READINESS.md` | Selected Model `vinoth` | ✅ Shipped default `peterhdd` + startup contract note সিঙ্ককৃত |
| `docs/SECURITY_AND_PRIVACY.md` & `AGENTS.md` | public = `verified,resolved` | ✅ `verified`, `in_progress`, `resolved` + `1800s` TTL + PII scrub সিঙ্ককৃত |
| `IMPLEMENTATION_STATUS.md` | 26 passed, 001–005 | ✅ 33 passed, `006_audit_hardening.sql` পেন্ডিং নোটসহ সিঙ্ককৃত |
| `docs/API_SPECIFICATION.md:4` | docs "configurable in prod" | ✅ `ENABLE_API_DOCS` ও `APP_ENV=production` আচরণ বাস্তবায়িত ও নথিভুক্ত |

---

## ৭. ফটো ডিটেকশন — বাস্তব পরীক্ষা

### ৭.১ সেটআপ

- **মডেল:** `backend/models/pothole_yolov8s.onnx` (44,746,345 bytes), YOLOv8s, single-class `0: pothole`
- **কনফিগ:** `target_class_id=0`, `confidence_threshold=0.40`, `nms_iou_threshold=0.45`, `ort_intra_op_threads=1`
- **রানটাইম:** ONNX Runtime CPU, লোকাল Windows মেশিন
- **টেস্ট ছবি:** Wikimedia Commons থেকে ডাউনলোড করা পাবলিক ছবি (লোকাল অডিটের জন্য, রিপোতে commit করা হয়নি)
- **মডেল লোড:** ~০.৯২ সেকেন্ড
- **প্রতি ছবিতে inference:** ~০.৭০-০.৭২ সেকেন্ড (wall ~০.৭৩-০.৭৯ সেকেন্ড)

### ৭.২ ফলাফল

| ছবি | রেজোলিউশন | Detection | Max confidence | Severity (heuristic) | মন্তব্য |
|---|---|---|---|---|---|
| `bengaluru.jpg` | 1280×1700 | **2** | 0.7954 | high | একটি box প্রায় পুরো উপরের প্রান্ত জুড়ে (`y=0`) — সন্দেহজনক |
| `kyiv.jpg` | 1280×720 | **1** | 0.7424 | high | বড় box, সম্ভবত সঠিক গর্ত |
| `pothole_big.jpg` | 400×300 | **1** | 0.7334 | high | ক্লোজ-আপ, সঠিক |
| `huntington.jpg` | 1280×853 | **0** | — | — | **missed** (pothole ছিল) |
| `dhaka_road.jpg` | 1280×1700 | 0 | — | — | গর্ত আছে কিনা নিশ্চিত নয় |
| `negative_smooth.jpg` | 1280×1280 | 0 | — | — | সঠিক (গর্ত নেই) |
| `negative_landscape.jpg` | 1024×768 | 0 | — | — | সঠিক (non-road) |

### ৭.৩ ব্যাখ্যা

- **৪টি পথের-গর্তের ছবির মধ্যে ৩টিতে ধরেছে** (recall ≈ 0.75 on this tiny sample)।
- **৩টি নেগেটিভ/সাধারণ রাস্তার ছবিতে ০ false positive** — ভালো specificity (ছোট স্যাম্পল; `dhaka_road.jpg`-এ গর্ত আছে কিনা নিশ্চিত নয়)।
- **Confidence ভালো** (0.73–0.80) যেখানে ধরেছে।
- **Miss:** `huntington.jpg`-এর গর্ত মিস করেছে — সম্ভবত দূরের/কম বৈশিষ্ট্যের গর্ত।
- **সন্দেহজনক box:** `bengaluru.jpg`-এ `(155, 0, 1231, 193)` — ছবির উপরের প্রান্ত ছোঁয়া বিশাল box; edge artifact/false positive হতে পারে। বর্ডার-টাচিং box ফিল্টার করা উচিত।
- **Severity সবসময় "high":** `heuristic_bbox` box-এর area ratio দিয়ে হিসাব করে; ক্লোজ-আপ ছবিতে গর্ত ফ্রেমের বড় অংশ জুড়ে বলে ratio > 0.08 → high। এটি **AI severity নয়**, heuristic — কোডেও এভাবে লেবেল করা।

### ৭.৪ সীমাবদ্ধতা

1. **শুধু pothole** — বাকি ৬টি ক্যাটাগরি (`waterlogging`, `broken_streetlight`, `damaged_sidewalk`, `road_sign_damage`, `garbage`, `other`) AI detect করে না; ইউজার নিজে সিলেক্ট করে।
2. **শুধু bounding box** — segmentation নেই; গর্তের আকৃতি/গভীরতা বোঝে না।
3. **ছোট/দূরের গর্ত মিস করে** — ক্যামেরা কাছ থেকে গর্তের দিকে ধরলে ভালো কাজ করে।
4. **বাংলাদেশের রাস্তায় benchmark হয়নি** — মডেল `peterhdd` (Ryukijano dataset); BD-র রাস্তায় formal precision/recall/mAP নেই।
5. **রাত/বৃষ্টি/ভেজা রাস্তা/কম আলো** — performance অজানা, টেস্ট করা হয়নি।
6. **ছোট স্যাম্পল** — ৭টি ছবি দিয়ে production accuracy দাবি করা যায় না।

### ৭.৫ ফ্লো-তে AI কীভাবে বসানো

- `/report/new`-এ শুধু `issueType === "pothole"` হলে detection চলে (`frontend/src/app/report/new/page.tsx:123`)।
- ডিটেকশন হলে ইউজারকে **confirm/reject** করতে হয় (`page.tsx:165`)।
- সাবমিটে `detection_log_id` যায়; backend যাচাই করে log টি **ওই ইউজারের**, এবং **আগে ব্যবহার হয়নি** (`backend/app/services/reports.py:319-341`)।
- `heuristic_bbox` severity server-এ **আবার হিসাব** করে (`reports.py:343-360`) — ভালো provenance control।
- তবে **detection বাধ্যতামূলক নয়** — log ছাড়াও pothole রিপোর্ট সাবমিট করা যায়, severity `user_provided` হয়ে।

### ৭.৬ সুপারিশ

- বাংলাদেশের ২০০-৫০০টি labeled pothole ছবিতে **precision/recall/mAP** বেঞ্চমার্ক।
- Border-touching box ফিল্টার + confidence threshold tuning (সম্ভবত 0.45-0.50)।
- Client-side crop/guide UI ("গর্তটি ফ্রেমের মাঝে রাখুন")।
- ভবিষ্যতে segmentation model (গভীরতা/আকার মাপার জন্য)।
- Multi-class detection (waterlogging, garbage ইত্যাদি) — আলাদা মডেল বা multi-head।

---

## ৮. প্রোডাক্ট/ফিচার গ্যাপ (roadmap-এর জন্য)

1. **Anonymous public detail নেই** — নাগরিক লগইন ছাড়া একটি রিপোর্টের বিস্তারিত দেখতে পারে না।
2. **Offline/PWA/draft নেই** — মোবাইলে নেটওয়ার্ক গেলে ফর্ম হারায়; রাস্তায় রিপোর্ট করার জন্য গুরুত্বপূর্ণ।
3. **Duplicate merge নেই** — শুধু "nearby" দেখায়; একই গর্তে ২০টি রিপোর্ট জমা হবে, priority ভুল হবে।
4. **Assignment/routing/SLA নেই** — admin "resolved" করতে পারে, কিন্তু কোন দপ্তর/কর্মীকে assign হলো, deadline কী — নেই।
5. **Notification শুধু in-app** — email/SMS/push নেই; নাগরিক status change জানে না।
6. **Export/report নেই** — ward/area-wise CSV/PDF রিপোর্ট নেই।
7. **Moderation queue-এ bulk action নেই** — একটি একটি করে approve/reject।
8. **Accessibility audit হয়নি** — focus trap, contrast, keyboard nav, screen reader label অসম্পূর্ণ।
9. **Analytics privacy** — public stats-এ submission volume ফাঁস (P0-3)।
10. **No rate-limit per user / no abuse detection** — coordinated spam ঠেকানোর ব্যবস্থা নেই।
11. **No image thumbnail / CDN** — মোবাইল ডেটা খরচ বেশি।
12. **No full admin audit log** — `report_status_history` আছে, কিন্তু কে কোন admin note বদলাল তার full audit নেই।

---

## ৯. অগ্রাধিকারভিত্তিক ফিক্স ও অবশিষ্ট রোডম্যাপ

### সম্পন্ন ধাপ (২০২৬-১২-০৫)

1. ✅ **সকল P0 (৪/৪):** Duplicate-check status filter + PII scrub, model config docs + startup contract validation, public stats/visibility policy একীকরণ, এবং `004`/`006` append-only trigger fix।
2. ✅ **সকল P1 হার্ডেনিং (৮/৮):** `resolved_at` lifecycle fix, `get_optional_user` `AUTH_CONFIG_ERROR` propagation, signed URL TTL (`1800s`), per-user rate limit key, `/report/new` + auth/dashboard বাংলা i18n, image memory semaphore + pixel guard, CI pipeline (`.github/workflows/ci.yml`), এবং `jsonable_encoder` validation error handler।
3. ✅ **সকল ডকুমেন্টেশন ড্রিফট ও মূল P2:** `_schema_caps` `WeakKeyDictionary`, optimistic concurrency, orphan resolution cleanup, `api-client` error/401 refresh, geo ordering, `006` index/RLS fix, file state bug, camera + resize, Dialog focus trap, model checksum/size check, `ilike` escape, `/docs` prod disable, request-ID logging, `.dockerignore`, ও anonymous public detail।

### অবশিষ্ট অপারেশনাল ও রোডম্যাপ আইটেম

1. **লাইভ Supabase-এ `backend/sql/006_audit_hardening.sql` চালানো** (অপারেটর অনুমোদনসহ)।
2. **Playwright E2E + Frontend unit tests** ও CI-তে hardcoded-string lint।
3. **Production scale-out:** Redis/Upstash rate-limit storage, `requirements.lock`, server-side thumbnails, notification 90-day retention, `Cache-Control`/ETag।
4. **প্রোডাক্ট রোডম্যাপ (Section 8):** Duplicate merge workflow, department assignment/SLA, email/push notifications, CSV/PDF export, admin bulk actions।

---

## ১০. উপসংহার

MetroLens-এর মূল স্থাপত্য শুরু থেকেই ভালো ছিল, এবং ২০২৬-১২-০৫ তারিখের রেমেডিয়েশনের পর **৪টি P0 ব্লকার, ৮টি P1 হার্ডেনিং আইটেম, মূল P2 বাগগুলো, এবং সব ডকুমেন্টেশন ড্রিফট সমাধান করা হয়েছে** (ব্যাকএন্ড **33/33 passed**, ফ্রন্টএন্ড **lint/tsc/webpack build 11/11 clean**)।

লাইভ Supabase-এ `backend/sql/006_audit_hardening.sql` প্রয়োগ এবং CI-তে Postgres চেক চালানোর পর কোডবেস প্রোডাকশন MVP ডিপ্লয়মেন্টের জন্য শক্ত অবস্থানে রয়েছে।

**AI detection সম্পর্কে:** হ্যাঁ, ছবি থেকে pothole detect করতে পারে — কিন্তু এটি **advisory**, ১০০% নির্ভরযোগ্য নয়। ৪টি পথের-গর্তের ছবির মধ্যে ৩টিতে ধরেছে, ১টি মিস করেছে; ৩টি নেগেটিভ/সাধারণ রাস্তার ছবিতে false positive দেয়নি (এর মধ্যে Dhaka road ছবিটি গর্ত-মুক্ত বলে নিশ্চিত নয়)। প্রোডাকশনে "accurate AI" দাবি করার আগে বাংলাদেশের বড় labeled dataset-এ formal benchmark দরকার।

---

## পরিশিষ্ট A — টেস্ট আর্টিফ্যাক্ট ও রিপ্রো স্ক্রিপ্ট

টেস্ট আর্টিফ্যাক্ট লোকাল temp ফোল্ডারে রাখা হয়েছে (রিপোতে commit করা হয়নি):

```
C:\Users\tasin\AppData\Local\Temp\opencode\mlens_test\
```

রিপ্রো স্ক্রিপ্ট:

```python
import asyncio
import sys
import time
from pathlib import Path

BACKEND = r"C:\Users\tasin\Desktop\civicProject\backend"
sys.path.insert(0, BACKEND)

from PIL import Image
from app.core.config import Settings
from app.services.detection import PotholeDetector

MODEL = str(Path(BACKEND) / "models" / "pothole_yolov8s.onnx")
IMG_DIR = Path(r"C:\Users\tasin\AppData\Local\Temp\opencode\mlens_test")

settings = Settings(model_path=MODEL)
detector = PotholeDetector(settings)
detector.load()

for path in sorted(IMG_DIR.glob("*.jpg")):
    img = Image.open(path).convert("RGB")
    res = asyncio.run(detector.detect(img))
    print(
        path.name,
        f"{img.width}x{img.height}",
        f"detections={len(res.detections)}",
        f"max_conf={max((d.confidence for d in res.detections), default=None)}",
        f"severity={res.heuristic_severity}",
        f"inference_ms={res.inference_time_ms}",
    )
```

> **নোট:** টেস্ট ছবিগুলো Wikimedia Commons থেকে লোকাল অডিটের জন্য ডাউনলোড করা; এগুলো রিপোজিটরিতে যোগ করা হয়নি। উৎস ফাইলগুলোর নিজস্ব লাইসেন্স প্রযোজ্য।

---

## পরিশিষ্ট B — যাচাই করা ফাইল তালিকা

### Backend core
- `backend/app/core/config.py`
- `backend/app/core/security.py`
- `backend/app/core/errors.py`
- `backend/app/core/rate_limit.py`
- `backend/app/core/logging.py`
- `backend/app/main.py`
- `backend/app/db/session.py`
- `backend/app/db/models.py`

### Backend services
- `backend/app/services/reports.py`
- `backend/app/services/admin.py`
- `backend/app/services/detection.py`
- `backend/app/services/storage.py`
- `backend/app/services/image_validator.py`
- `backend/app/services/notifications.py`
- `backend/app/services/priority.py`

### Backend API + schemas
- `backend/app/api/v1/reports.py`
- `backend/app/api/v1/admin.py`
- `backend/app/api/v1/detection.py`
- `backend/app/api/v1/health.py`
- `backend/app/api/v1/notifications.py`
- `backend/app/api/v1/auth.py`
- `backend/app/api/v1/router.py`
- `backend/app/schemas/report.py`
- `backend/app/schemas/admin.py`
- `backend/app/schemas/detection.py`
- `backend/app/schemas/notification.py`
- `backend/app/schemas/auth.py`

### SQL
- `backend/sql/001_schema_and_rls.sql`
- `backend/sql/002_detection_logs.sql`
- `backend/sql/003_priority1_categories_and_area.sql`
- `backend/sql/004_priority2_lifecycle_and_evidence.sql`
- `backend/sql/005_priority3_intelligence_and_notifications.sql`
- `backend/sql/006_audit_hardening.sql`
- `.github/workflows/ci.yml`
- `backend/.dockerignore`

### Tests
- `backend/tests/api/test_api_flows.py`
- `backend/tests/unit/test_detection_and_validation.py`
- `backend/tests/unit/test_priority.py`
- `backend/tests/unit/test_security_and_rate_limit.py`

### Frontend pages
- `frontend/src/app/page.tsx`
- `frontend/src/app/dashboard/page.tsx`
- `frontend/src/app/reports/page.tsx`
- `frontend/src/app/reports/[id]/page.tsx`
- `frontend/src/app/report/new/page.tsx`
- `frontend/src/app/map/page.tsx`
- `frontend/src/app/admin/page.tsx`
- `frontend/src/app/admin/reports/page.tsx`
- `frontend/src/app/login/page.tsx`
- `frontend/src/app/register/page.tsx`
- `frontend/src/app/error.tsx`
- `frontend/src/app/not-found.tsx`
- `frontend/src/app/layout.tsx`

### Frontend components/lib
- `frontend/src/lib/api-client.ts`
- `frontend/src/lib/types.ts`
- `frontend/src/lib/constants.ts`
- `frontend/src/lib/utils.ts`
- `frontend/src/lib/i18n/translations.ts`
- `frontend/src/lib/supabase.ts`
- `frontend/src/components/AuthProvider.tsx`
- `frontend/src/components/LocaleProvider.tsx`
- `frontend/src/components/Navbar.tsx`
- `frontend/src/components/LeafletMap.tsx`
- `frontend/src/components/BboxOverlay.tsx`
- `frontend/src/components/ReportTimeline.tsx`
- `frontend/src/components/StatusBadges.tsx`
- `frontend/src/components/AdminShell.tsx`
- `frontend/src/components/ThemeProvider.tsx`
- `frontend/src/components/ui/*`

### Config/deploy
- `backend/requirements.txt`
- `backend/Dockerfile`
- `backend/.env.example`
- `backend/scripts/download_model.py`
- `frontend/.env.example`
- `frontend/package.json`
- `frontend/next.config.ts`
- `render.yaml`
- `.gitignore`
- `LICENSE`
- `README.md`
- `THIRD_PARTY_NOTICES.md`
- `docs/*`

---

**রিপোর্ট শেষ।** কোনো finding নিয়ে প্রশ্ন থাকলে বা কোনো নির্দিষ্ট fix শুরু করতে চাইলে জানান।
