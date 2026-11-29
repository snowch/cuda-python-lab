# Issue 64 — From array layout to warp sectors

**Current teaching correction:** [Independent review response — prediction/evidence alignment and coalescing vocabulary](prediction-review/README.md), tested at `facb1ba660a3da7130de3a1d852d00abd47d2862`. This report supersedes the earlier prompt screenshots; it also records a fresh byte-identical course replay.

**Earlier interaction update:** [Lesson 1 reference-gate correction and evidence](reference-gate/README.md), tested at `8c8970c9fbdb0891e6757da07e5b94c1a5608df8`. The original acceptance evidence below records its original exact source revision; the reference-gate report records the subsequent direct-selection and visual reruns.

## Scope and design

Implementation source: [`5108792178e816f92306621c34068a264c1a09af`](https://github.com/snowch/cuda-python-lab/commit/5108792178e816f92306621c34068a264c1a09af).
Base: merged #61, `297a77808adeb3388fbba98ef3111ad775f0ba7c`. PR #65. Workstream A only. No simulator, runtime, timing model, divergence, quality or research changes. Both videos retained.

Applied the repository-design guide, Frontend Design (layout and hierarchy), and Instructional Design (prerequisites, prediction, feedback). Reviewed the outline, transfers, coalescing, and divergence routes. Rather than adding another generic dashboard, the lesson walks from a selectable small matrix to a simple warp instruction, then to the actual transpose. All core controls are visible. Read/write columns only appear side by side at widths where they fit. The local source excerpt preserves syntax highlighting, with the guard or assignment highlighted based on the selected lane; the full Python program remains in the existing editor. All diagrams are connector-free. The same visual language, typography, theme tokens, and workbench carry through the course.

Review discoveries and corrections:

- axe found cell accessible names did not include their displayed numbers; names now include both number and coordinates. The source excerpt now has keyboard focus and wraps at narrow widths. Dashed guard borders replace clipped numerical dash suffixes. The final scans are recorded below. The subsequent full-page visual inspection caught an equal-specificity CSS override that still clipped the last source line. Increased only the scoped selector specificity and added an actual excerpt-scroll-width regression; the final 320px excerpt visibly wraps the complete assignment.
- The original exercise and native notebook retain the print edit; the browser and notebook exported-case prediction both ask about the extra slice when present. The archived replay only needed opening the disclosed prior guide before selecting a task; no authored instruction, expected output, or replay ledger changed.
- No new storage implementation: preparation, Undo, shared kernel, independent host drafts, predictions, export, backup, and completion use existing paths. The visualization never writes the editor. It is explicitly fixed to the authored examples after arbitrary edits.
- The model does not claim measured sector counters, cache behavior, DRAM traffic, execution time, or scheduler cycles. Each distinct-sector calculation concerns a single source-level four-byte access per active lane, with stated illustrative alignment. The actual Console verifies transposed values.

## Acceptance matrix

| Criterion | Evidence |
|---|---|
| 3×4 row-major element, word 6, byte 24, byte positions 24–27; relative vs absolute and data vs launch shape | [layout screenshot](screens/390-layout.jpg); model/browser tests |
| SM, resident warp, 32 lanes, eligible vs issued, x-fastest mapping | full screenshots; explanatory source and [coalescing tests](../../../tests/coalescing.test.mjs) |
| One-instruction stride/alignment, 8 and 32 lanes, 1/2/4/5/32 sectors | model tests; [alignment screenshot](screens/390-alignment.jpg) |
| Unseen inference, lane 7 stride 2 base +4 gives byte address 60, sector 1 | [prediction feedback](screens/390-address-prediction.jpg), keyboard test |
| Actual wide read 1/write 8; read 4/write 32; narrow x-fastest guard, block (1,1), offsets 60–64, sectors 7/8; distinct input/output pitches | model tests; [edge state](screens/320-dark-warp.jpg); [wide before reveal](screens/wide-eight-read.jpg), [eight lanes after reveal](screens/wide-eight-reveal.jpg), [full warp](screens/wide-full.jpg), [guarded lane](screens/narrow-guard.jpg), [model states](model-states.json) |
| Both starters and original print edit for both shapes, independent CPU oracle, original program/actual outputs preserved | [experiments.json](experiments.json), [programs](programs/), [run harness](run.mjs); [Console](screens/390-light-console.jpg) |
| Strict known source and stale/error handling; shared kernel, own case drafts/notes, safe Undo, notebook, failed save | [preservation](preservation.json), [harness](preservation.mjs), [failed save](screens/failed-save.jpg), [failed run](screens/failed-run.jpg); visual harness and full regression suite |
| Responsive 320/390/820/1024 portrait and 1440 desktop both themes; keyboard, touch, reduced motion, 200% native zoom, focus, names, source and no root overflow | [rendered.json](rendered.json), [visual harness](inspect.mjs), [all rendered states](screens/all-rendered-states.zip), [contact sheets](screens/); [wrapped 320px excerpt](screens/320-light-excerpt.jpg); [200% light](screens/200-percent-light.jpg), [200% dark](screens/200-percent-dark.jpg) |
| Two-tab upgrade with earlier pinned release before restart, exact source/notes/case/completion, actual offline execution and unchanged media hashes | [offline.json](offline.json), [offline harness](offline.mjs), [offline log](offline.txt) |
| Stage/caption parity and stable media | [recording parity](recording-parity.md), offline playback/captions, [probe](coalescing-ffprobe.json) |
| Whole course regression / original 96-record replay, native CPU-only PTX and notebook checks | logs below; unchanged ledger, test suite and workflow |

## Visual review

[Previous 390px lesson](screens/baseline-390-light.jpg) compared with the revised [full desktop light](screens/1440-light-page.jpg) and [dark](screens/1440-dark-page.jpg) pages. Inspect the [full page contact sheet](screens/page-contact-sheet.jpg), [warp](screens/warp-contact-sheet.jpg), [editor](screens/editor-contact-sheet.jpg) and [Console](screens/console-contact-sheet.jpg) across ten width/theme pairs. The archive includes original-size screenshots for each, plus states for row-major layout, alignment, quiz and native 200% zoom. Chromium 159.0.8154.6. The phone layout is long because the teaching sequence and editor remain visible; native editor horizontal scrolling is retained for complete Python lines, while the short worked excerpt wraps. No root horizontal overflow. Reduced motion set for the visual journey. Full-page screenshots after a saved edited journey show the prior guide disclosure open, which is intentional retained state.

## Exact revision and reproduction record

The final production change after `862e7ac1f85835462caaa76e6cc7b00b1b645c2e` is the scoped CSS specificity fix and two strengthened source geometry assertions; no compiler, model arithmetic, fixtures, output checking, storage or notebook source changed after that revision.

| Local execution | Exact tested source commit | Result / evidence |
|---|---|---|
| Final build and focused tests | `5108792178e816f92306621c34068a264c1a09af` | 4/4, [focused.txt](focused.txt) |
| Final visual journey and model-state captures | `5108792178e816f92306621c34068a264c1a09af` | 10 width/theme pairs, actual 200% zoom both themes, zero axe WCAG A/AA findings, local excerpt geometry, [visual.txt](visual.txt), [rendered.json](rendered.json) |
| Actual four transpose runs, failed save/error, separate case work, offline upgrade | `862e7ac1f85835462caaa76e6cc7b00b1b645c2e` | [runs.txt](runs.txt), [preservation.txt](preservation.txt), [offline.txt](offline.txt) |
| Complete npm test (twice) | `4ba821cd3f7eb58fd619ada0dcbcd13dd8c47965` and `862e7ac1f85835462caaa76e6cc7b00b1b645c2e` | 68/68 each, [first clean full run](regression-pre-accessibility.txt), [second full run](regression.txt) |
| npm run test:runner | `862e7ac1f85835462caaa76e6cc7b00b1b645c2e` | 1/1, [runner.txt](runner.txt) |
| Native notebook and CPU-only PTX | `4ba821cd3f7eb58fd619ada0dcbcd13dd8c47965` | 8/8 and 38/38 exports, PTX 17 lessons + native labs; [notebooks.txt](notebooks.txt), [ptx.txt](ptx.txt) |
| Original replay | `4ba821cd3f7eb58fd619ada0dcbcd13dd8c47965` | All 38 pristine cases and 51 instructions; 96 records byte-identical, [guides.txt](guides.txt), [replay-sha256.txt](replay-sha256.txt) |

Reproduction: use a clean checkout, `npm ci`, `npm run build`; the native tests use the pinned native requirements from CI. Run `node docs/testing/issue-64/run.mjs /tmp/transpose-evidence`, `node docs/testing/issue-64/capture-model.mjs /tmp/model-evidence`, `node docs/testing/issue-64/preservation.mjs /tmp/preservation-evidence`, `node docs/testing/issue-64/inspect.mjs /tmp/rendered-evidence /path/to/axe.min.js /path/to/base/dist` (set PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH to the installed Playwright Chromium executable for native zoom), and `node docs/testing/issue-64/offline.mjs /path/to/base/dist dist /tmp/offline-evidence`. Run `GUIDE_EVIDENCE=file:///tmp/replay/ node docs/testing/issue-45/run-guides.mjs` with the output directory created first; compare against the unchanged original ledger. The evidence harnesses write outside the checkout so release identity is stable. Final-head GitHub CI is required in addition to local evidence.

The initial full test attempt mutated the checkout while the deterministic-build test was running, so its release-ID assertion failed; this was a verification setup mistake, not silently counted as a passing test. Subsequent whole-suite runs use isolated clean checkouts and unmodified tests apart from the additional coalescing assertions and opening the existing task disclosure in the replay harness.

## Verification limitations

The browser's pinned compiler and GPGPU-Sim execute the actual code. The model is analytical, not an observation of memory transactions. CPU notebook tests validate exports and checks, PTX compilation is cross-compilation, and neither establishes physical GPU execution. No physical-device checks, assistive technology speech review, human listening review of the recordings, native performance measurements, or formal learner study were carried out. These remain independent gates. No simulator or media replacement. Model recommended by issue was Astra High; implementation uses Sol under owner's earlier credit instruction.
