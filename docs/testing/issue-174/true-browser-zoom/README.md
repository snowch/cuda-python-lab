# True Chromium browser zoom (supplemental)

Source PR head: `98b36a40936717a7d2fd82f39082878073d4747b`. No source changes.
Chromium 156.0.8078.79 persistent contexts, isolated profiles, browser settings
`chrome://settings/appearance` → 200% via the native zoom control.
DPR 2, physical viewport widths 1440 and 780, effective CSS widths 720 and
390, both themes. Actual document and header scroll widths fit; all three
global tool targets at least 48×48 CSS px, no clipping/overflow. Screens
from CDP Page.captureScreenshot fromSurface, not CSS zoom; no CSS alterations.
`truezoom.json` and `log.txt` contain actual measured geometry. These are
supplemental, evidence-only files on a separate branch to avoid restarting
exact-head CI on the implementation PR.
