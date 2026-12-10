# MetroLens — Hackathon Demo Plan (Dhaka City Corporation Scope)

**Date:** 2026-12-09 · **Status:** Approved working plan · **Deadline:** working website submission due 2026-12-10
**Scope decision:** Demo ships for **Dhaka City Corporation only** — which in practice means the two corporations, **DNCC (Dhaka North City Corporation)** and **DSCC (Dhaka South City Corporation)**, split since 2011.

---

## 1. Goal

A working, deployable website where:

1. A citizen uploads a hazard photo + location (Dhaka).
2. AI (direct Gemini API, no local ML model) screens the photo; the citizen confirms/rejects.
3. The system shows **which city corporation** the location belongs to (DNCC/DSCC) and the **proposed department** for the issue category (rule-based, not AI).
4. Admin verifies/moderates as today; citizen tracks status in-app.
5. Honest labeling throughout: AI-detected vs user-provided vs rule-based, no government integration claims (AGENTS.md rule 5).

**Explicitly OUT of scope for tomorrow (deferred, listed in §7):** email notifications, officer role/queues, ward-level routing, ONNX removal, README overhaul, DB persistence of assignments.

---

## 2. Verified facts (as of 2026-12-09)

### 2.1 Jurisdiction boundary data — SOLVED ✅

**Source: OCHA COD-AB (Common Operational Dataset, Bangladesh)**
- Dataset page: <https://data.humdata.org/dataset/cod-ab-bgd>
- Resource used: `bgd_admin_boundaries.geojson.zip` (HDX resource id `6f9c8c5c-3388-4813-8b0f-7b53b6f687ad`), file content dated 2025-12-08.
- License: open (OCHA COD-AB, CC BY attribution) → must credit in `THIRD_PARTY_NOTICES.md` + footer.
- Package contains `bgd_admin0..3.geojson`. City corporations live in **admin3** (same tier as upazilas).

**The two features we bake into the backend:**

| Feature name | `adm3_pcode` | District | Area |
| --- | --- | --- | --- |
| `Dhaka South City Corporation` | `BGD.003.001.006` | Dhaka | ~98.94 km² |
| `Dhaka North City Corporation` | `BGD.003.001.007` | Dhaka | ~205.29 km² |

**Point-in-polygon sanity tests (6/6 passed, coordinates as `lng=x, lat=y`):**

| Test point | lat, lng | Expected | Result |
| --- | --- | --- | --- |
| Banani | 23.7937, 90.4066 | DNCC | ✅ DNCC |
| Lalbagh | 23.7197, 90.3878 | DSCC | ✅ DSCC |
| Gulistan | 23.7245, 90.4110 | DSCC | ✅ DSCC |
| Uttara | 23.8759, 90.3795 | DNCC | ✅ DNCC |
| Keraniganj | 23.7000, 90.3200 | outside both | ✅ None |
| Gazipur | 24.0050, 90.4260 | outside both | ✅ None |

Combined raw JSON size of the two polygons: **~158 KB** — ship as-is, no simplification needed.

**Regeneration snippet** (if polygons ever need re-extraction from a newer COD-AB):

```python
import json
d = json.load(open("bgd_admin3.geojson", encoding="utf-8"))
out = [f for f in d["features"]
       if f["properties"].get("adm3_pcode") in ("BGD.003.001.006", "BGD.003.001.007")]
# keep: adm3_name, adm3_pcode, geometry
```

**Sources that were checked and do NOT carry the DNCC/DSCC split** (do not retry blindly later):
- OpenStreetMap/Overpass: `overpass-api.de` permanently banned this dev machine's IP; `overpass.private.coffee` and `overpass.kumi.systems` return `runtime error: open64` (broken DB); `overpass.osm.jp` / `maps.mail.ru` time out; `overpass.openstreetmap.fr` whitelist-only.
- geoBoundaries ADM3 (544 features): upazilas only, no city corporations.
- GADM 4.1 level 3 (545 features): upazilas only.
- Nominatim: reverse geocode returns only "ঢাকা মহানগর" (metropolitan) — no north/south split; searching the names returns office buildings, not boundaries.
- Future (post-hackathon, ward-level): HDX "Dhaka City Corporation Wards" datasets, GroupMappers ArcGIS dashboard (ArcGIS REST `FeatureServer/0/query?f=geojson`), OSM ward relations once Overpass access is restored.

### 2.2 Gemini API status — ACTION REQUIRED ⚠️

- The project default `gemini-2.5-flash` is **deprecated**: AI Studio requests auto-route to **`gemini-3.5-flash-lite`** (<https://aistudio.google.com/docs/deprecations>). Our code/log still claims "gemini-2.5-flash", which is misleading.
- Decision: pin `GEMINI_MODEL=gemini-3.5-flash-lite` (official replacement target, free tier, fastest family member, minimal thinking default). Log the response's real `modelVersion` in `detection_logs`. Upgrade candidate for later: `gemini-4-hydrogen` (free tier, faster/biggor; test if time permits).
- Free-tier per-model RPM/RPD are **no longer published on the docs page** — read them in AI Studio → rate-limit page. Docs: <https://aistudio.google.com/docs/rate-limits>.
- Privacy: free-tier requests may be "used to improve our products" (Google pricing page) → add a one-line citizen-facing disclosure.
- Retry: one retry on 429/503 with short backoff; manual submission always available (AI is advisory).
- `backend/.env` on the dev machine has **no `GEMINI_*` variables at all** → Gemini has never actually been run end-to-end locally; only the parser unit test ran. Treat "AI detection doesn't work well" (Tanim, 2026-12-08) as unverified until tested against the live API with real photos.

### 2.3 Email — NOT feasible for tomorrow (deferred)

- Supabase default SMTP: **2 messages/hour**, and without custom SMTP it only delivers to **project team members' addresses** — this is why registration confirmation mails never arrived (Supabase docs: <https://supabase.com/docs/guides/auth/auth-smtp>). Workaround for demo: turn **Confirm email OFF**.
- Resend free: 3,000/mo, 100/day, 3 domains — but `onboarding@resend.dev` sandbox can only send to the account owner's own email; arbitrary recipients need a verified domain (<https://resend.com/docs/knowledge-base/403-error-resend-dev-domain>). We do not own a domain → citizen email updates + authority email dispatch are **post-hackathon** items.

---

## 3. Implementation plan (ordered)

### 3.1 Backend — jurisdiction lookup (no DB migration)

- New file: `backend/app/data/dhaka_city_corporations.geojson` — baked `{ name, pcode, geometry }` for the two features + attribution comment.
- New service: `backend/app/services/jurisdiction.py`
  - Pure-Python ray casting (Polygon + MultiPolygon with holes; `lng=x, lat=y`).
  - `resolve_jurisdiction(lat, lng) -> JurisdictionInfo { code: "dncc"|"dscc"|"unknown", label_en, label_bn }`.
  - Deterministic, zero external calls, zero DB reads → safe on Render Free cold start.
- Wire into response schemas (`ReportDetail`, `PublicReportItem`, admin list) **computed at read time** from stored lat/lng. No new columns.
- `unknown` (outside both polygons) → label "Outside Dhaka City Corporation — admin assigns".
- Tests: `backend/tests/unit/test_jurisdiction.py` with the six §2.1 points + hole handling.

### 3.2 Backend — department rule table

- New: `backend/app/services/departments.py` (or a config block in the same module): deterministic mapping, labeled `rule_based`:

| Category | Proposed department (EN / BN) |
| --- | --- |
| pothole | Roads & Infrastructure / সড়ক ও অবকাঠামো |
| damaged_sidewalk | Roads & Infrastructure / সড়ক ও অবকাঠামো |
| waterlogging | Drainage & Waterlogging / পানি নিষ্কাশন |
| garbage | Waste Management / বর্জ্য ব্যবস্থাপনা |
| broken_streetlight | Street Lighting / সড়কবাতি |
| road_sign_damage | Traffic & Signage / ট্রাফিক ও চিহ্ন |
| other | General / সাধারণ |

- Exposed in the same schemas as `assigned_department` (+ EN/BN labels), always prefixed "proposed (rule-based)" in UI. Admin override is **not persisted** tomorrow; the label stays "proposed".
- UI copy must never claim actual dispatch to the city corporation (AGENTS.md rule 5).

### 3.3 Backend — AI path

- `app/core/config.py`, `backend/.env.example`, `render.yaml`: default `GEMINI_MODEL` → `gemini-3.5-flash-lite`.
- `app/services/vision_llm.py`: capture `modelVersion` from the API response; pass through to `DetectionLog`; one retry on 429/503.
- New public endpoint `GET /api/v1/config` → `{ "ai_screening_enabled": bool }` (true iff `DETECTION_PROVIDER != "onnx"` and key set). No secrets.
- Keep ONNX fallback code untouched on main for tomorrow (live Render runs it; removal is post-hackathon).

### 3.4 Frontend

- `lib/types.ts` + `lib/api-client.ts`: new fields (`jurisdiction`, `assigned_department`), `getConfig()`.
- `lib/constants.ts`: jurisdiction labels (EN/BN) + department labels (EN/BN).
- Badges on: report/new preview, reports/[id], admin queue ("Dhaka North City Corporation" + "সড়ক ও অবকাঠামো (প্রস্তাবিত)").
- AI gating: `/report/new` fetches `/api/v1/config`; hides the AI screening block when disabled; manual submit always available.
- Landing (`app/page.tsx`) + `translations.ts`: Dhaka-scoped story — "ঢাকার নাগরিকের সমস্যা, সঠিক সিটি কর্পোরেশনের সঠিক বিভাগে পৌঁছে দেওয়ার প্ল্যাটফর্ম"; strip infrastructure jargon from citizen-facing copy; hide the stats section entirely when the backend is unreachable (no "— / offline" broken look); small "AI-assisted" note instead of the big amber disclaimer; one-line Google data-use disclosure.
- Demo login button on `/login` (fills + submits from `NEXT_PUBLIC_DEMO_EMAIL` / `NEXT_PUBLIC_DEMO_PASSWORD`); citizen-level account only; rotate after the demo.
- Check Leaflet default center = Dhaka.

### 3.5 Attribution & honesty

- `THIRD_PARTY_NOTICES.md`: OCHA COD-AB (CC BY) entry.
- Footer: "Boundaries © OCHA COD-AB (CC BY) · Photos may be processed by Google Gemini API".

### 3.6 Verify → deploy → smoke

1. `pytest tests/unit tests/api` (expect all green + new jurisdiction tests).
2. `npx tsc --noEmit` && `npm run lint` && `npm run build`.
3. Push → Render + Vercel redeploy → check `/ready` (`llm_configured: true`).
4. Live smoke: submit 2–3 real reports near the demo venue → confirm DNCC/DSCC badge → admin verify → public map shows them.

### 3.7 Optional: labelled demo rows when there is no time to submit live

If the live map is still empty minutes before presenting, seed the scripted demo rows
instead of faking anything in the UI:

```bash
cd backend
.venv/Scripts/python.exe scripts/seed_demo_reports.py            # dry run: prints the plan only
.venv/Scripts/python.exe scripts/seed_demo_reports.py --confirm  # writes 6 [DEMO] rows
.venv/Scripts/python.exe scripts/seed_demo_reports.py --clean --confirm  # remove them after
```

- 3 real DNCC coordinates (Banani, Uttara, Gulshan) + 3 real DSCC coordinates (Dhanmondi, Motijheel, Lalbagh), verified against the OCHA COD-AB polygons by the script itself.
- Every row starts with `[DEMO]`, carries an `admin_notes` seed note, and sets **no AI flags** — nothing pretends to be model output or a real citizen submission.
- Statuses cover `verified` (×3), `in_progress`, `resolved`, plus one `pending` so the moderator queue is not empty.
- Photos are placeholder object paths, so cards render without an image; do not claim real photo evidence.
- Re-running is idempotent (fixed ids), and `--clean` deletes only these rows.
- **Live Supabase needs real auth identities**: `profiles.id` references `auth.users(id)`, so the script provisions `demo.citizen@metrolens.app` and `demo.admin@metrolens.app` through the Supabase Admin API and prints a one-time random password for each. It never borrows a real citizen's account (that would inflate their civic points). Use `--reporter <uuid>` / `--reviewer <uuid>` to reuse existing profiles instead.
- If the project has no admin yet, the demo moderator account is the quickest way to demo verification; rotate or delete it after the event with `--clean --confirm`.

---

## 4. User manual actions (blocking, not code)

1. **Supabase Dashboard → Authentication → Sign In / Providers → Email → turn OFF "Confirm email".** Otherwise judges cannot register at all (default mailer sends only to team addresses, 2/hour).
2. **Render → metrolens-api → Environment → set `GEMINI_API_KEY`** (from AI Studio), keep `GEMINI_MODEL` at `gemini-3.5-flash-lite`.
3. **Create demo accounts** (citizen + admin): register after step 1, then promote admin via `update public.profiles set role='admin' where id='<uuid>';` — share the credentials for the demo login button.

---

## 5. Risks & mitigations

| Risk | Mitigation |
| --- | --- |
| Gemini free-tier quota exhausted mid-demo | AI is optional; manual submit path always works; keep-warm ping keeps Render awake |
| Render cold start during judging | Non-blocking `/health` warm-up already exists; open the site 5–10 min before presenting |
| Point falls outside both polygons (venue edges / typo pin) | `unknown` → honest "admin assigns" label; demo venues are inside DNCC/DSCC |
| Gemini returns low-quality boxes | Boxes are advisory; citizen confirms; severity stays `heuristic_bbox` |
| Demo credentials leak in env vars | Citizen-level account only; rotate password after demo |
| "AI slop" perception | Citizen-facing copy rewritten; jargon stays in README/docs only |

---

## 6. Deployment targets & endpoints

- Frontend: <https://metrolens24.vercel.app> (Vercel)
- Backend: <https://metrolens-7ova.onrender.com> (Render Free; currently ONNX-only until key set)
- Key endpoints touched: `/ready` (llm_configured), `/api/v1/config` (new), `/api/v1/detection/screen`, `/api/v1/reports*`, `/api/v1/admin/*`

---

## 7. Post-hackathon backlog (in priority order)

1. Email pipeline: custom SMTP (Resend + verified domain) + `email_outbox` table written in the same transaction as status changes + background sender; citizen status mails + new-case mails to configured authority inboxes only.
2. Officer role + department-scoped queues; persist `assigned_department` + `assignment_source` in DB (migration 007).
3. Ward-level routing (HDX wards / ArcGIS GroupMappers layers) + SLA & escalation.
4. Remove ONNX path (`PotholeDetector`, `/detection/potholes`, Dockerfile model download, `opencv-python-headless`, `onnxruntime`) → smaller image, faster cold start; revisit license (AGPL was chosen for the Ultralytics model, ADR-004/009).
5. README/docs overhaul; split `services/reports.py` (1,087 lines); drop `SchemaCapabilities` compat layer; notification localization; frontend tests; keep-warm workflow.

---

## 8. References

- OCHA COD-AB Bangladesh: <https://data.humdata.org/dataset/cod-ab-bgd>
- Gemini deprecations: <https://aistudio.google.com/docs/deprecations> · Models: <https://aistudio.google.com/docs/models> · Pricing: <https://aistudio.google.com/docs/pricing> · Rate limits: <https://aistudio.google.com/docs/rate-limits>
- Supabase SMTP limits: <https://supabase.com/docs/guides/auth/auth-smtp>
- Resend pricing / sandbox restriction: <https://resend.com/pricing> · <https://resend.com/docs/knowledge-base/403-error-resend-dev-domain>
