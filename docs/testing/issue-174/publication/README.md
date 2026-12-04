# Public GitHub Pages verification — #174

Actual published URL: https://snowch.github.io/cuda-python-lab/

Verified 2026-12-04 20:13–20:14 UTC using isolated real headless Chromium
156.0.8078.79, no local-server substitution, no artificial runner responses.
Main merge `fadf317157dd091f7e27c2c2304c0cc028387d8d`; successful main
[deployment](https://github.com/snowch/cuda-python-lab/actions/runs/47409323249).
The current public release manifest and page meta match release
`59901bc16f9d5c14f322ef4ebc4f1deca8fbeaf9e848b7f3509c1aba179c26ab`, commit
above, 250 files (58,233,524 bytes). Eight affected deployed header/runtime/
navigation assets individually verified by actual fetched length and SHA256
against the manifest. See release.json and asset-verification.json.

## Actual browser evidence (28 records, no page errors)

- Verified global runner neutral → real startup busy → ready → real run busy
  → ready with exact live GPGPU-Sim output `out = [42.0]`.
- Route navigation preserved that output, real learner Python exception remains
  local and available runner remains green; free-memory and actual cancelled
  startup correctly return neutral, because the worker is genuinely released.
- Responsive header screenshots and geometry at 320, 360, 390, 820, 1440 CSS
  px, light/dark. All existing tool labels one-line, 48px minimum targets,
  15px badge positioned at icon lower-right, no header overlap or page
  overflow. Keyboard open/Escape restores focus; touch-emulated activation
  and reduced motion used. Direct screenshot inspection of narrow dark
  ready and real disconnected saved green badge passed.
- Real full offline save from the public origin: blue transferring badge,
  verified green saved, disconnected page reload with green saved and exact
  release, saved prediction and local learner-error result retained, browser
  network disabled. No synthetic offline success.

The prior exact-application integration evidence also covers actual native
Chromium 200% zoom and induced infrastructure-failure regression. This
publication check does not deliberately break the live deployment, perform
a fresh update-upgrade experiment, claim physical GPU availability or test
a physical device/screen reader. User data exists only in the disposable
test browser. No app changes; evidence-only branch keeps main untouched.
