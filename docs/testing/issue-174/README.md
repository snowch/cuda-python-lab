# Issue #174 — compact global status verification

No change to course navigation, compiler, native notebooks or the simulator
execution model. Source implementation commit
`895c4df2a945d7309aec3fbd4a361be8649c9ec4`, test-only theme synchronisation
correction `3344124`; evidence-only commit follows. Before captures built from
`9c3c566d47cd187d25f0a7cc9936da4d8661ffc0`, the main revision at task start.
Browser: Chromium 156.0.8078.79, Node 24.22.3. Built local release assets; not
a claim about the current published Pages site or any physical GPU.

## Local test evidence

Commands use `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium` and
`CUDA174_EVIDENCE=docs/testing/issue-174` for captures.

- `npm run build`: successful.
- `node --test --test-timeout=180000 tests/code-runner.test.mjs`: 17/17,
  runner lifecycle tests plus actual Chromium simulator preparation, normal
  run (42), real learner program error (ready preserved), route transition,
  touch and keyboard operation, cancellation and free-memory transitions.
  Actual compiler/simulator startup and execution, not a mocked successful worker.
- `node --test --test-name-pattern 'Foreground hash' tests/download-recovery.test.mjs`:
  1/1. Actual altered download bytes rejected, paused badge asserted, verified
  bytes retained, resumption completed; saved badge asserted both before and
  after offline reload with learner work preserved.
- `node --test --test-name-pattern 'expired runtime' tests/deployment-assets.test.mjs`:
  missing deployed runtime archive triggers the red indicator and recovery
  dialog; preserved earlier output 42; recovered and ran edited program 43,
  green indicator asserted. See accompanying log.
- Required complete CI and independent review remain gates; see PR for status.
  No real NVIDIA/Jetson hardware claim, no physical-device/screen-reader test.

Earlier browser trial used an incorrect lesson heading; corrected to existing
route title. Enhanced trial encountered an asynchronous theme media/toggle
race; test-only correction uses actual root theme state and existing toggle,
then checks the rendered theme. Both failures were test setup, not reported as
passes. Final log is the corrected test run.

## Responsive evidence

Header screenshots `before-{width}-{theme}.png` and
`after-{width}-{theme}.png` cover 320, 360, 390, 820 and 1440 CSS px,
light/dark. Before: second status row; after: same terminal, one-line label,
bottom-right 15px badge, no clipped labels. Checked 48px targets, 24px icon,
8px gap, badge offsets, sibling alignment, no page horizontal overflow and
focus restoration after keyboard settings dialog. Touch-emulated Chromium
used for real interactions. `zoom-200-{theme}.png` show CSS 200% reflow at
780px physical viewport (390 effective CSS px); not OS-level browser zoom.

Inspect `initial.png`, `initialising.png`, `ready.png`,
`executing.png`, `program-error-ready.png`, `freed.png`, `cancelled.png`
and `runner-transitions.json` for actual runner changes. The JSON includes
observer samples before/after each DOM mutation (rendered badge updates during
microtask delivery), plus awaited states and accessible names. No permanent
execution-state wording in global header. Runner cancellation frees the
actual worker, hence grey not initialised, not red; normal completed/failed
learner code leaves an existing worker ready. No runner pause supported.
`runner-infrastructure-error.png` captures the actual recovery modal and
preserved previous Console output; test asserts the red badge and accessible
name. `runner-recovered.png` shows real green recovery.
`offline-paused.png` and `foreground-hash-verified-offline.png` show
actual amber pause and verified offline green tick after network disconnection.

Visual review directly inspected before/after narrow, desktop, 200% zoom,
offline saved and paused crops; design and instructional checks applied via
AGENTS.md and course design guide (no specialised design/learning skill
available in this environment). No change to instructional material.
