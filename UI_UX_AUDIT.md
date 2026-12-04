# MetroLens — UI/UX & Accessibility Audit (`UI_UX_AUDIT.md`)

**Audit Date:** 2026-12-04  
**Workspace:** `c:\Users\tasin\Desktop\civicProject`  
**Automated Check Baseline:** `impeccable detect --json frontend/src` → `0` mechanical findings (`[]`).

---

## 1. Visual Design System & Architecture Gaps

| Area | Current State | Issues & Transformation Opportunities |
| :--- | :--- | :--- |
| **Design Tokens (`globals.css`)** | Defines `--bg`, `--fg`, `--card`, `--muted`, `--border`, `--accent`, `--accent-fg` in `:root`, **but none are referenced** by components or Tailwind utilities. | Unify light + dark surface, text, border, status, and semantic tokens with CSS variables mapped into Tailwind v4 `@theme inline`. |
| **Typography (`layout.tsx`, `globals.css`)** | System UI stack only (`ui-sans-serif, system-ui, ...`); no `next/font/google` configuration; no Bangla font. | Load `Plus_Jakarta_Sans` (or `Inter`) + `Noto_Sans_Bengali` + `JetBrains_Mono` via `next/font/google` for sharp Latin hierarchy, crisp Bangla rendering, and tabular coordinates/IDs. |
| **UI Primitives** | Zero reusable `ui/` components (no `Button`, `Card`, `Input`, `Select`, `Textarea`, `Badge`, `Dialog`, `Toast`, `Skeleton`, `EmptyState`, `PageHeader`, `DataTable`). | Build accessible, keyboard-navigable UI primitives (`src/components/ui/`) following shadcn-style composition without heavy runtime bloat. |
| **Theme Support** | Light-only (`bg-slate-50`). | Add opt-in Light / Dark theme toggle persisted in `localStorage` with `prefers-color-scheme` support and high-contrast slate/navy dark palette. |
| **Feedback & Overlays** | Inline `error`/`notice` banners only; no toast notifications; no confirmation dialogs before destructive/irreversible admin actions (`Reject`, `Resolve`) or citizen submissions. | Add global `ToastProvider` (`aria-live="polite"`) and accessible `ConfirmDialog` (`role="dialog"`, focus trap / `Escape` close). |
| **Error & 404 Boundaries** | Missing `src/app/not-found.tsx` and `src/app/error.tsx`. | Add clean custom 404 and error recovery pages matching MetroLens branding. |

---

## 2. Duplicated Patterns & Component Audit

1. **Duplicated "Sign in required" Gate (5x)**: Identical unauthenticated fallback blocks are copy-pasted across:
   - `src/app/dashboard/page.tsx`
   - `src/app/report/new/page.tsx`
   - `src/app/reports/page.tsx`
   - `src/app/reports/[id]/page.tsx`
   - `src/app/admin/page.tsx` and `src/app/admin/reports/page.tsx` (Admin gate)
   - *Fix*: Extract `<AuthGate requireAdmin={...}>` with `?next=<pathname>` redirect preservation.
2. **Duplicated Issue Type Options (4x)**: Hardcoded `<option value="pothole">` lists appear separately in `/map`, `/report/new`, `/reports`, and `/admin/reports`.
   - *Fix*: Centralize issue category metadata (icons, bilingual labels, AI-support flag, marker colors) in `src/lib/constants.ts`.
3. **Duplicated Plain-Text Loading States (6x)**: `"Loading..."` strings instead of structured layout-preserving skeletons.
   - *Fix*: Extract `<Skeleton>` and page-specific skeleton presets.
4. **Hardcoded `Navbar.tsx` Only**: Admin routes (`/admin`, `/admin/reports`) lack a persistent workspace sidebar/sub-nav; citizen routes lack mobile quick-access polish.

---

## 3. Route-by-Route UX Review

### `/` (`src/app/page.tsx` — Landing)
- **What works**: Clear headline, honest AI disclaimer card, clear primary CTAs (`/report/new`, `/map`).
- **Issues**: Stats show `...` on load; no area-health summary or latest verified hazards strip; mobile hero spacing can be tightened.

### `/login` & `/register`
- **Issues**: `<label>` elements lack `htmlFor` + `id`; no password visibility toggle; no inline validation hints; no redirect back to requested route after sign-in.

### `/dashboard` (`src/app/dashboard/page.tsx`)
- **Issues**: Only 3 stat cards (`Total`, `Pending`, `Resolved`) — hides `Under Review`, `Verified`, and `In Progress`; lacks visual status distribution bar; lacks nearby public issues widget (Phase 3A).

### `/report/new` (`src/app/report/new/page.tsx`)
- **Issues**:
  - Only 4 categories instead of 7 (`broken_streetlight`, `damaged_sidewalk`, `road_sign_damage` missing).
  - Single long form with no **step progress indicator**, no **Review / Preview** step before submit, and no **Submission Confirmation** screen displaying tracking ID.
  - No **Duplicate Issue Warning** check when coordinates + category are selected.
  - `LocationPickerMap` height (`h-64`) is tight on desktop and lacks search-by-area or clear coordinate reset.

### `/map` (`src/app/map/page.tsx`)
- **Issues**:
  - Locked inside `max-w-7xl` padded container (`h-[520px]`) instead of responsive full-viewport map workspace.
  - Missing severity filter, area/keyword search, Map/List toggle, clustering for dense pins, slide-over issue detail panel (with community verification count/action), and clear visual legend.
  - Raw HTML string popup in `LeafletMap.tsx`.

### `/reports` & `/reports/[id]`
- **Issues**:
  - `/reports` has no search box, no pagination controls, and no category/priority badges.
  - `/reports/[id]` lacks a **status timeline** showing transitions + timestamps + admin attribution, lacks a mini location map preview, and lacks resolution evidence display.

### `/admin` & `/admin/reports`
- **Issues**:
  - `/admin` does not render `daily_counts` trend data even though the backend already returns it. Missing category distribution bars and area-based distribution.
  - `/admin/reports` uses a basic card list instead of a dense, scannable moderation table/split view; status dropdown shows invalid transitions; lacks team assignment input, resolution image/notes upload, confirmation dialog before `Reject`/`Resolve`, and audit timeline display.

---

## 4. Accessibility (WCAG 2.1 AA) Audit

| Check | Current Finding | Required Remediation |
| :--- | :--- | :--- |
| **Form Labels (`htmlFor` / `id`)** | Missing on `/login`, `/register`, `/report/new`, `/reports`, `/admin/reports`. | Associate every `<label>` via `htmlFor` and matching control `id`; add `aria-label` on icon-only buttons and filter selects. |
| **Keyboard Focus Indicators** | Multiple inputs use `focus:outline-none` with only a subtle border color change (`focus:border-teal-600`). | Enforce clear `focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2` across all interactive elements. |
| **Live Regions (`aria-live`)** | Dynamic errors, AI inference completion, and form notices do not announce via `aria-live`. | Use `role="alert"` for errors and `aria-live="polite"` for status/toast updates. |
| **Color & Contrast** | `text-slate-500` on `bg-slate-50` (`#64748b` on `#f8fafc`) is `~4.4:1` (borderline for small 12px text). | Darken muted text to `slate-600` (`#475569`, `> 7:1` on light) and use accessible contrast in dark mode. |
| **Color-Only Meaning** | Map markers (`red`, `teal`, `emerald`) rely solely on color in legend. | Pair marker colors with status/category icons, badges, and text labels in legend, list view, and popups/drawers. |
| **Touch Targets & Mobile** | Compact `py-1.5` navbar/filter controls fall under `40–44px` height on touch devices. | Ensure minimum `40px` (`h-10` / `min-h-[44px]` on mobile primary actions) touch targets and responsive drawers/modals. |
