# MetroLens — Screenshots Guide

No UI screenshots are committed yet. Add captured PNG screenshots of the running application here using the exact filenames below so the root [README.md](../../README.md) preview section renders cleanly.

## Recommended Captures

| Filename | Page / Route | What to Capture |
| :--- | :--- | :--- |
| `01-landing.png` | `/` | Hero banner, live public database metrics, and workflow overview |
| `02-ai-detection.png` | `/report/new` | Uploaded pothole photo with SVG bounding-box overlay, confidence badge, and Confirm/Reject controls |
| `03-public-map.png` | `/map` | Interactive Leaflet + OpenStreetMap view showing verified/resolved markers, filter controls, and popup |
| `04-citizen-dashboard.png` | `/dashboard` | Citizen summary cards (total, pending, resolved) and recent reports list |
| `05-admin-moderation.png` | `/admin/reports` | Admin moderation queue with private signed-URL evidence preview, status transition selector, and notes |
| `06-admin-analytics.png` | `/admin` | Live SQL status/type breakdown and ONNX AI telemetry metrics |

## Capture Guidelines

- Capture at `1280×800` (desktop) and optionally `390×844` (mobile) using real database records—never fabricated mock numbers.
- Redact or use demo accounts only; never include private tokens, `.env` values, or Supabase dashboard secrets in screenshots.
