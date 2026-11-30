# #104 — Guided debugging: diagnose a missing write

[Issue #104](https://github.com/snowch/cuda-python-lab/issues/104), workstream A. Accepted base `3e68baeab7f0df44df95a28e05622e79c69d4abc` (includes accepted #102/#103). Tested application commit `4678f63054e7e0a1815c6fba9b51521f9670ee53`, release `50548a7ef956a1e19e2577969756d05b03de0ccbe43e3a501efb2574735d043e`.

## Implementation and scope

The first debugging investigation is integrated with the three-element Lesson 2 rather than creating a duplicate fixture/editor or a simulated desktop debugger. Its single visible method is reproduce → state intended result → locate first disagreement → inspect launch, thread, condition and values → change one thing → rerun against independent reference. Existing launch controls, preparation/undo, notes, source map, actual launch metadata and Console/timeline remain. A 1×1 launch is recognized only when the learner edits actual Python, not a new fixture or a fourth prepared launch option. The follow-on synchronization lesson is linked, not reimplemented.

The CPU-style reference adds input pairs independently of launch geometry; no use of coverage or modeled expected output in the reference. It is compared only with a successful actual GPGPU-Sim stdout array from the exact open source and case with a run ID. Status/values are withdrawn for edits, pending, errors and cancellation; custom source remains runnable but the fixed reference is not asserted. The separate ownership count is explicitly source-derived; even equal printed values are not proof of an executed write. Existing selected-line/What/Why, block/thread and output tiles, and local variables show the worked cause; actual launch arguments and stdout remain separately identified. No source model is claimed as a native instruction trace, breakpoint, live stepping or CUDA-GDB capture.

## First-use / learner-facing design review

Applied repository-linked Frontend Design and Instructional Design skills and AGENTS.md / course design guide. Retained visual hierarchy, theme tokens, compact local comparison and direct touch/keyboard selection rather than adding another inspector selector or stepper. Lesson 1 uses chronological Previous/Next because its steps depend on preceding states. Here inspecting any logical tile is an independent question; selection highlights the relevant line and leaves focus/scroll on that tile. No new connector diagram. Proof of navigation and comparison is the actual browser journey, not just text review.

| New concept | Visible preparation | First task using it |
|---|---|---|
| Host/device, thread, kernel, copied array | Lesson 1 source/What/Why and actual output | Lesson 2 three additions |
| Grid, block, local/global index, SM mapping | Existing Lesson 2 foundations, actual dimensions and worked formula before cuda.grid(1) | Choose logical thread; compare 2×2 and 1×4 |
| Bounds guard, no launched owner | Foundations contrast valid indices with launch; guard and logical coverage | Tap i=3 in 1×4, then missing output index 2 in 1×2 |
| Breakpoint, stepping, thread focus | Visible How a debugger helps glossary before source map | Worked source line and direct focus, explicitly not a live debugger |
| Local variable and watch | Glossary gives i and i < n before inspector fields | Inspect source-derived coordinates/guard, inputs and output |
| Bug, independent reference, first disagreement | Visible Debug method and first starter step; reference explanation in Console | Correct run, 1×2 fault, repair |
| Sentinel | Optional diagnostic explicitly defines −1 as a marker and explains zero could be unchanged or valid | Make last input sum zero; compare zero then −1 then repaired run |
| Transfer of method | Unseen safe variation explicitly changes kernel[2,2] to kernel[1,1] with starter inputs/zero initialization | Predict both missing owners, run, inspect first difference, repair and rerun |

Prose review: definitions precede actions; 2×2 correct, 1×4 guard-false and 1×2 missing-owner are concrete contrasts; instructions specify exact edits and expected evidence locations without requiring a prediction submission or revealing the unseen output in the task. Console first disagreement names index, printed and intended values; coverage never asserts execution state. Wording refined after phone walkthrough to pluralize uncovered indices and make optional preparation explicit. Notebook adds the method, vocabulary, and new exact edit exercise; existing authored cells/cases are unchanged. Existing optional linked CUDA-GDB / Nsight Compute mapping stays unchanged; no new commands, sanitizer claim or native installation required.

## Reproduction and limits

Node 24.22.3, Python 3.12.14, Chromium 156.0.8078.79, Playwright. Tests use actual browser-based Numba/GPGPU-Sim, not a substitute. Recommend GPT-6.2 Astra High per issue; exact model/effort of this execution is not independently exposed, so not asserted. CPU-only native/PTX compilation; no NVIDIA GPU, native debugger, native sanitizer, desktop tool run, actual mobile device, or learner study. Existing professional-tool mapping is optional and not new native evidence. No timing claims or research infrastructure changes.

Reproduce from the application checkout:
```sh
export PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium
npm run build
node docs/testing/issue-104/visual.mjs /tmp/issue104-visual /path/to/axe.min.js
node docs/testing/issue-104/offline.mjs /tmp/issue104-offline
npm test
npm run test:runner
python tests/test_notebooks.py
python scripts/check_native.py --ptx --cpu-only
```

## Acceptance evidence

- [Actual runs and visual observations](visual.json), [screenshots](screens/), [script](visual.mjs): 38 unique successful run IDs from exact tested app, including four complete continuous journeys (390/light, 390/dark, 820/light, 820/dark), all with actual stdout, source, source SHA-256, case, launch report, PTX, independent reference and comparison status. No fake runs or renderer substitutions. Correct starter/repaired output [11,22,33]; regrouped 1×4 [11,22,33] with launched i=3 false guard; faulty 1×2 [11,22,0], first differing output index 2; unseen edited 1×1 [11,0,0] first differing output index 1, missing 1 and 2. Opposite input pair with zero initial [11,22,0] matches the reference but has missing owner; sentinel changes only initial value to −1, exposes [11,22,−1], and repaired 2×2 produces [11,22,0]. The four downloaded unseen notebooks preserve exact source plus current prediction.
- Eight actual viewport/theme combinations at 320/390/820/1440, 44 CSS px minimum tile height, no root/panel overflow, zero scoped axe WCAG 2 A/AA/2.1 AA violations. Both real Chromium 200% zoom themes at effective 720 CSS px / DPR 2; no clipping. Tap and Enter retained local tile focus and zero scroll shift. Personally viewed screenshots of the changed source/guard, no-owner tile and unread values, the result and sentinel states, narrow 320, 390, tablet 820, 1440, both themes and real zoom, and Lesson 1 reference at 390/820 both themes. The model uses direct selection, not a duplicated stepper; the comparison is next to actual output. The follow-on link navigated to the real synchronization lesson ([log](link.log)).
- Final visual script resumed from the already-completed 390/light journey and eight matrix rows at this same tested SHA after the initial script assumed v1 localStorage existed in a fresh second browser. [Attempt log](visual-resumed-attempt.log) preserves the script error; [final log](visual.log) plus combined JSON establish the other three journeys and zoom. Earlier exploratory runs of the previous source commit had script-only introduction-dialog and asynchronous preparation waits; corrected before final evidence, not treated as successful acceptance runs.
- [Offline browser evidence](offline/offline.json), [log](offline.log), [export](offline/offline-export.ipynb), [script](offline.mjs): installed release and disabled network; actual 2×2, edited 1×2 and restored 1×2 runs, current comparison persists after reload, stale comparison withdrawn on undo, prepare/undo and restore/undo, exact local JSON trace/export and notebook, completion and notes, unrelated Lesson 1 work, and all 42 retained media files.
- [Full regression](npm-test.log) **112/112 passed**, including newly expanded exact-source/reference unit and actual correct/fault/fix, sentinel, custom/error/cancel checks in existing suite. Previous in-progress suite intentionally stopped for wording refinement; final suite is at the tested application SHA.
- [Notebook checker](notebook.log) 8/8, 36/36 exports validated against nbformat, every authored start compiled as Python; the archived simulator ledger remains independently checked. [PTX compilation](native.log) 17 course kernels plus native tile/fusion/debugging kernels and optional compiler lab (CPU only).
- [Baseline release comparison](baseline-comparison.json): accepted #103 tested build and current release each contain 161 payload files; 154 unchanged byte-for-byte (including runtime and videos). No files added/removed; only six intended module/style files plus index release identity differ. The generated artifact set is retained in [tested release](tested-release.json).
- [Real Numba/GPGPU-Sim runner](runner.log) **1/1 passed**, exact application SHA, no replaced runtime.

A minor inherited label uses “1 logical threads” for the new one-thread exercise in the launch-observation detail. Its numeric launch and independent comparison are correct; this is cosmetic wording, not an evidence or source mismatch.
