# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**Citizens in Dhaka, Bangladesh** — primary audience. On a phone, often outdoors and on a slow connection, standing next to the hazard. They want to report a pothole, flooded road, dead streetlight, or waste pile in under two minutes, and they want to see that someone official confirmed it and that it was fixed.

**Municipal moderators** — secondary audience. On a desktop, working a queue. They inspect photographic evidence, confirm or reject the hazard, assign severity and department, and attach proof of resolution. They value speed, an audit trail, and no ambiguity about what is official.

## Product Purpose

MetroLens turns citizen photographs of road and civic hazards into a verified, public, map-based record that a city corporation can act on and citizens can track. Success means a reported hazard reaches the right proposed department with trustworthy evidence, and that residents can see what is verified, in progress, and resolved without being exposed to unverified noise.

## Positioning

A verified-only public record with visible data provenance. Every public report is moderator-approved; every severity is labelled by its source (user-provided, heuristic bounding-box estimate, or admin-verified); every department assignment is explicitly rule-based, not an official government integration. The AI screens pothole photographs; it never decides what becomes public.

## Operating Context

- Reporting happens on mobile, frequently one-handed, at the roadside, with camera and location permissions.
- Moderation happens in a desktop browser against a live queue with images, coordinates, and lifecycle history.
- The interface ships in English and Bangla; both are first-class and the language switch is persistent.
- Public map data is rendered on OpenStreetMap tiles and is subject to the public-endpoint privacy rules.
- The backend can be cold-starting on free hosting; the UI must explain waiting and retry honestly.

## Capabilities and Constraints

- Report submission: photo upload with client-side resize, optional AI screening (ONNX CPU), map pin or GPS, category, description, severity, optional area name.
- Lifecycle: pending/submitted → under_review → verified → in_progress → resolved, plus rejected and reopen paths; admin transitions are the only way into the public map.
- Public endpoints expose only verified, in_progress, and resolved reports, with no reporter PII and no private storage paths.
- Community confirmation is a signed-in citizen action; it does not publish a report.
- Duplicate detection within 150 m warns the reporter but never blocks a submission.
- Area health is a transparent aggregate indicator, not an official municipal rating.
- No real government system is integrated. No AI severity prediction exists; bounding-box severity is a heuristic and must be labelled as such.

## Evidence on Hand

- The live deployment and its seeded database are the only real content source for public metrics; sample locations used in design are illustrative and must be labelled synthetic or replaced by live data.
- No testimonials, customer logos, press coverage, or benchmark numbers exist and none may be invented.

## Product Principles

1. **Show the evidence, not the claim.** Photographs, timestamps, coordinates, provenance labels, and audit history carry trust; adjectives do not.
2. **The city is the subject.** The map, the street, and the reported site stay primary; chrome recedes around them.
3. **Fast on a phone, precise on a desktop.** The reporting path is short and thumb-reachable; the moderation path is dense and keyboard-friendly.
4. **Two languages, one voice.** Bangla and English are equal citizens of the interface, never an afterthought translation strip.
5. **Never fake authority.** Anything heuristic, proposed, or synthetic is named as such in the interface.

## Accessibility & Inclusion

- Mobile-first, large touch targets, visible focus, and keyboard-complete moderation.
- Body text and controls must meet WCAG AA contrast in both light and dark themes.
- The product must remain usable on a slow mobile connection: no blocking web fonts, no layout-shifting media.
