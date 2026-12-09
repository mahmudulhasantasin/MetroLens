---
name: MetroLens
description: A verified civic record for Dhaka — ink on paper, press red for signal, rules instead of shadows.
colors:
  paper: "#eef0ec"
  sheet: "#f9faf6"
  sheet-deep: "#e2e6df"
  ink: "#14140f"
  ink-secondary: "#3d3d34"
  ink-muted: "#63625a"
  rule: "#d2d6cd"
  rule-strong: "#a5aa9e"
  press: "#c3111a"
  press-deep: "#8e0a10"
  verified: "#0d6b46"
  review: "#1c4e8a"
  active: "#8a5200"
  alert: "#a80f17"
typography:
  display:
    fontFamily: "Archivo, Noto Serif Bengali, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.4rem, 5.6vw, 4.2rem)"
    fontWeight: 800
    lineHeight: 1.02
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Archivo, Noto Sans Bengali, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.6rem, 3vw, 2rem)"
    fontWeight: 700
    lineHeight: 1.18
    letterSpacing: "-0.018em"
  title:
    fontFamily: "Archivo, Noto Sans Bengali, ui-sans-serif, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 700
    lineHeight: 1.18
    letterSpacing: "-0.018em"
  body:
    fontFamily: "Archivo, Noto Sans Bengali, ui-sans-serif, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0em"
  label:
    fontFamily: "JetBrains Mono, ui-monospace, Menlo, monospace"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: "0.12em"
rounded:
  default: "2px"
  none: "0px"
spacing:
  xxs: "4px"
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  xxl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.default}"
    padding: "10px 14px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.press}"
    textColor: "#ffffff"
  button-secondary:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.default}"
    padding: "10px 14px"
    height: "40px"
  input:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.default}"
    padding: "8px 12px"
    height: "40px"
  card:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "0px"
    padding: "20px"
---

# Design System: MetroLens

## Overview

**Creative North Star: "The Urban Record"**

MetroLens looks like the printed municipal record it aspires to be: ink on uncoated paper, ruled
lines, reference numbers, and a single press-red accent reserved for what needs a decision. Nothing
floats. Nothing glows. A surface earns its place by holding evidence, a number, or a rule — the way a
case file holds a photograph and a signature.

The product is a civic instrument, not a government portal. It avoids grey forms and bureaucratic
tables by borrowing the craft of an independent newspaper: an oversized editorial voice for the
thesis of each page, a tight monospace voice for dates, coordinates, tracking numbers, and audit
entries, and a dense but calm ledger for anything that repeats. Everything a citizen photographs
passes through the same visible pipeline — drafted, screened, verified, resolved — and the interface
says which stage it is in wherever it appears.

The material is flat by default. Depth is expressed with hairline rules, doubled rules under page
heads, tonal paper shifts, and the printed artefacts of the record: registration corner marks on
photo plates, a rotated rubber stamp on a verified or received state, a numbered pin on the map.
Colour never decorates; it reports provenance.

**Key Characteristics:**
- Paper-and-ink palette with one rationed press-red signal, plus four meaning-carrying inks.
- Rules, not shadows: hairlines, doubled top rules, and tonal paper steps build hierarchy.
- Editorially scaled display type against a monospace record voice.
- Square, printed geometry (2px corners), never pills or glass.
- Provenance labels on every machine-derived value (`heuristic_bbox`, `rule-based`, `user provided`).
- Bangla-first line-height and letter-spacing corrections whenever `html[lang="bn"]`.

## Colors

A warm paper ground, near-black ink, and five signal inks that each mean one thing.

### Primary
- **Press Red** (#c3111a): the only accent. Active navigation rule, primary form action, severity
  alert, required-field asterisk, evidence-plate corner marks, selected map pin. Reserved for
  decisions and active state; never used as decoration or a background wash outside `press-wash`
  panels that mark a selected record.

### Secondary
- **Verified Green** (#0d6b46): resolved reports, verified stamps, success toasts, resolution
  evidence panels. Never used for anything that is still awaiting moderation.
- **Review Blue** (#1c4e8a): under-review and in-progress states, informational panels, the
  "AI suggests a different category" advisory.
- **Active Amber** (#8a5200): duplicate warnings, heuristic severity advisories, GPS caveats —
  caution that is not an error.

### Neutral
- **Paper** (#eef0ec): page ground. The widest surface, always the least saturated.
- **Sheet** (#f9faf6): a record laid on the paper — cards, forms, tables, the navbar body.
- **Sheet Deep** (#e2e6df): inset areas, skeletons, map plates, hover fills.
- **Ink** (#14140f): body text, page rules, the dark bands at the head and foot of the page.
- **Ink Secondary** (#3d3d34): secondary navigation and labels that must still read at body weight.
- **Ink Muted** (#63625a): datelines, hints, coordinates captions, provenance labels.
- **Rule** (#d2d6cd): the default hairline. Every boundary in the product is either this or `Rule
  Strong` (#a5aa9e); there are no other dividers.

### Named Rules
**The One Signal Rule.** Press red may cover at most one element per view at full strength. If two
red elements compete in a screen region, one of them is not a decision — remove it.

**The Provenance Rule.** Every colour that implies a state must be accompanied by a word naming the
state. Colour never carries meaning alone; it reinforces a label that is already there.

## Typography

**Display Font:** Archivo (variable width) with Noto Serif Bengali for Bangla display
**Body Font:** Archivo with Noto Sans Bengali
**Label/Mono Font:** JetBrains Mono

**Character:** A grotesque with a newspaper's confidence — very tight tracking at display size, low
contrast, no softening — set against a monospace that behaves like a register stamp. Bangla is not a
fallback: it has its own display face and its own metrics corrections, because most citizens read
the record in Bangla first.

### Hierarchy
- **Display** (800, `clamp(2.4rem, 5.6vw, 4.2rem)`, 1.02): one per page. Carries the page's thesis,
  never a product slogan. Bangla display drops to 700 weight, 1.24 line-height, zero tracking.
- **Headline** (700, `clamp(1.6rem, 3vw, 2rem)`, 1.18): section openings on the landing page and
  record sheets.
- **Title** (700, 15–18px, 1.18): record titles, card heads, section heads inside forms.
- **Body** (400, 15px, 1.55): prose capped at 66–72ch; record metadata sits at 12–13px and never
  drops below 12px.
- **Label** (500, 12px, 0.12em, uppercase, tabular numerals): datelines, ordinal step numbers,
  status codes, coordinates, table heads. Always monospace, always tracked, never used for sentences.

### Named Rules
**The Two Voices Rule.** Prose is set in the grotesque; anything the record asserts as fact — a
tracking ID, a timestamp, a coordinate, a model name, a lifecycle code — is set in the monospace and
never mixed inside the same line at the same weight.

**The Bangla Metric Rule.** Any new display or title style must declare its `html[lang="bn"]`
counterpart. Bangla never inherits Latin letter-spacing or sub-1.2 line-height.

**The Legibility Floor Rule.** No rendered text — functional or otherwise — sits below 12px,
including datelines, table heads, badges, map attribution, pin ordinals, and stamps. Density is won
with rules, tracking, and tonal steps, never by shrinking type past the floor.

## Layout

A single 1240px shell (`max-w-[1240px]`) with 16/24/32px gutters at sm/lg, and a 14px-tall sticky
navigation whose top strip is a dark dateline band. Pages are composed of full-bleed ruled sections
separated by 32–56px, not floating cards.

Recurring spatial models:
- **Record sheet:** a bordered `Sheet` panel with a doubled ink rule under its header strip, used for
  the reporting wizard, the report detail page, and the moderation inspector.
- **Ledger:** a full-width rule-separated list where each row carries an ordinal, a tracking ID, and
  a right-aligned figure. Never a card grid for repeating data.
- **Work desk:** a 5/7 split at `lg` for the moderation queue (queue on the left, evidence inspector
  on the right), collapsing to a single column with an in-place "Back to queue" action.
- **Figure band:** four to six equal cells divided by hairlines, each with a monospace label above
  and an oversized figure below. Used for dashboards and admin telemetry.

Responsive behaviour: the hero, workflow, and figure bands stack to one column below `sm`; the map
switches to a list panel; the moderation queue hides the list once a report is opened; the step bar
in the reporting wizard stays a three-cell row with truncated labels.

## Elevation & Depth

Flat, with print artefacts instead of shadows. There is no ambient shadow system, no glass, no
blurred panels. Depth comes from four devices: tonal paper steps (`paper → sheet → sheet-deep`),
hairline rules that separate everything that is different, a doubled ink rule at the top of a page
or record sheet, and registration corner marks on photographic plates. The single exception is the
map pin, which carries a 2px hard offset shadow so it can sit above street texture, and the Leaflet
popup, which gets a low, tight shadow to separate it from the map.

**The Flat-By-Default Rule.** If a surface needs a shadow to be legible, its hierarchy is wrong —
resolve it with a rule, a tonal step, or a stronger ink border first.

## Shapes

Squared to the point of print. Interactive controls use a 2px corner radius (`rounded-[2px]`); cards,
record sheets, plates, map, and table cells use square corners. Borders are 1px `Rule` or `Rule
Strong` by default and 1.5–2px ink for the authoritative edge of a record. No pills, no capsules, no
circular icon buttons; badges and stamps are rectangles. The only rotated element in the system is
the verification stamp (−2.4°), and it must read as an applied stamp, not a sticker.

## Components

### Buttons
- **Shape:** 2px radius, 1px border always present, min-height 32/40/48px for sm/md/lg.
- **Primary:** ink fill with paper text; on hover the fill and border flip to press red. Reserved for
  the single most consequential action on a page.
- **Secondary:** sheet fill, `Rule Strong` border, ink text; hover deepens the fill to `Sheet Deep`.
- **Outline:** transparent with an ink border; inverts to an ink fill on hover — used for lifecycle
  actions and filters that must not outrank the page action.
- **Danger:** press-red fill, white text; only for reject/delete transitions.
- **Hover / Focus:** 150ms colour and border transitions, a 1px downward press on `:active`, and a
  2px press-red focus ring at 2px offset. Disabled drops to 45% opacity.

### Chips
- **Style:** 1px `Rule Strong` border, no fill, 12px semibold ink text, optional leading 6px
  colour square for category or state. Status chips double as the label for their colour.
- **State:** selected filter chips invert to ink; severity chips carry their own ink (press, active,
  verified) and always keep a text label.

### Cards / Containers
- **Corner Style:** square.
- **Background:** `Sheet` on `Paper`; `Sheet Deep` for insets and skeletons.
- **Shadow Strategy:** none — see Elevation & Depth.
- **Border:** 1px `Rule` for a working surface, 1px `Rule Ink` for a record sheet.
- **Internal Padding:** 16px on dense surfaces, 20px on record sheets, 24–32px on editorial panels.
- **Header:** a 32–40px strip with a monospace dateline on the left and a state label on the right,
  closed by a 2px ink rule.

### Inputs / Fields
- **Style:** 40px minimum height, 1px `Rule Strong` border, `Sheet` fill, 13px ink text, 2px radius.
- **Focus:** border shifts to ink and a 2px press-red outline sits flush at 0 offset; hover darkens
  the border to ink before focus.
- **Labels:** 12px semibold ink with a press-red asterisk for required fields; hints are 12px
  `Ink Muted`; errors replace the hint in press red and set `role="alert"`.

### Navigation
- A dark ink dateline band (date · Dhaka / "Verified reports only") above a 56px paper bar with a
  square lens mark, the wordmark, and Bangla subline. Desktop links are 12.5px semibold with a 2px
  underline that turns press red when active; the right side holds the locale toggle, theme toggle,
  notifications, and account actions. Below `lg`, links collapse into a full-width square menu.

### Signature Components
- **Record pin (map):** a small paper rectangle with a 1.5px ink border, a hard 2px offset shadow, a
  monospace ordinal, and a 4px colour bar for category or state. Selected pins invert to ink with a
  press-red ring.
- **Verification stamp:** 1px current-colour border with a 3px inner keyline, monospace uppercase at
  0.1em tracking, rotated −2.4°, used for Received / Verified / Rejected states.
- **Evidence plate:** a `Sheet Deep` panel with press-red registration corners, holding a photograph
  and its bounding boxes, captioned in monospace with model name and inference time.
- **Basemap:** Leaflet tiles are toned toward paper (`saturate(0.5) contrast(1.04)`) in light mode and
  inverted to a night edition in dark mode, so only the numbered record pins and their category bars
  carry saturated colour. Attribution stays legible at 12px.

## Do's and Don'ts

### Do:
- **Do** put a monospace dateline or provenance label on every surface that shows machine-derived or
  official data; name the source (`rule-based`, `heuristic_bbox`, `admin verified`).
- **Do** separate repeating data with rules and ordinals, not with cards.
- **Do** keep press red to one decisive element per region, and pair every colour with its word.
- **Do** give Bangla its own line-height (≥1.24 display, ≥1.4 titles) and zero tracking.
- **Do** use 2px corners on controls and 0px on containers; keep borders at 1px unless the edge is
  authoritative.
- **Do** show a loading state as tonal blocks in the same geometry as the content that replaces them.

### Don't:
- **Don't** add shadows, glows, gradients, glass, or blurred overlays; use a rule or a tonal step.
- **Don't** use pills, capsules, or fully rounded corners anywhere in the product.
- **Don't** place an eyebrow or kicker line above a heading; datelines belong in the sticky band, in a
  card header strip, or under the heading as a caption with real content.
- **Don't** build page structure from identical icon + heading + paragraph card grids.
- **Don't** use monospace as a costume for "technical"; it is reserved for record facts.
- **Don't** introduce a colour outside the five signal inks for a state, and never let a decorative
  colour imply a status.
- **Don't** label anything as AI-predicted severity, official department dispatch, or a government
  integration; the record is explicit that these are heuristics and rule-based proposals.
