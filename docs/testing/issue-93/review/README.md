# Issue #93 — response to independent review

[CHANGES_REQUESTED](https://github.com/snowch/cuda-python-lab/pull/94#issuecomment-7265973031), reviewed head `6bd3c5cb4037da908d72a3cf8168237ef89aba3a`. Corrected application/test revision `4dd382a16f086ddc65cfee732ab43ad153d47cbc`; subsequent evidence-capture fix and archive do not change application payloads. The prior acceptance record and historical evidence remain intact.

## 1. Notebook prerequisite ordering

The first actual markdown cell now starts with the fixed three-element 2 × 2 example: arrays and length, launch arguments, block and grid, CPU/GPU/SMs, repeated local numbering, x coordinates, global index construction, `cuda.grid(1)`, and bounds guard/no-owner distinction. It explicitly identifies the example as fixed before asking the reader to predict the actual exported program. There is one exported-program prediction, with actual launch dimensions, inputs and initial output for recognized sources and an honest custom-source warning for unsupported edits. The stale “above” reference and duplicate starter question are gone. The program cell still contains the exact selected source; original numbered legacy tasks and fixture identities are unchanged.

[Raw browser-exported first markdown and source](rendered.json) (`notebooks` array) preserve actual order for the starter, regrouped, insufficient, three optional diagnostic variants and custom source. The new unit test checks all 12 recognized variants plus custom, the first-use positions, one prompt, actual-source context and exported program equality. Native notebook validation also passed all 39 exports.

## 2. Explicit comparison action and Undo

The visible tasks now say “Choose 1 × 4, select Apply edits to Python, predict the output, then select Run,” and the same sequence for 1 × 2. The local preview explanation explicitly says Python remains unchanged until Apply. [Focused regression](focused.log) checks the full downloaded Python is byte-identical after choosing each launch, the intended launch appears in the preview, Apply performs exactly the intended change, Undo returns to the previous program and Restore preserves the starter and learner note. The rendered verifier repeats full downloaded-source checks in the four phone/tablet theme combinations and tests both edits and Undo throughout the responsive matrix.

## 3. Compact, truthful inspector

The six essential selected-thread fields use two compact columns at phone widths and three at wider widths, with field/value labels retained. The redundant read/write row is removed because the local equation, guard explanation and selected array table already supply it. Source-derived provenance remains visible; launch-wide details stay in the existing Launch Statistics disclosure. For global thread 3, the panel displays actual logical coordinates and `i < n` false, with no output selected. For position 2 under 1 × 2, the title explicitly says “Selected output 2 · no launched owner,” the thread-local field list is emptied and hidden, and the explanation states no coordinates or guard were evaluated. Launch-wide dimensions remain accessible in the separate disclosure. No extra controls or scheduling claims.

Field-list heights measured on the actual prior reviewed build and revised app (CSS pixels, excluding heading/provenance/disclosures):

| Viewport | Prior | Revised | Reduction |
| --- | ---: | ---: | ---: |
| 390 both themes | 521.89 | 100.17 | 80.8% |
| 820 both themes | 295.48 | 65.98 | 77.7% |

At 320 the visible field list measures 100.17 CSS px; all ten viewport/theme combinations have no root, source or field-label overflow, minimum 44 px selection targets, and keyboard/touch/scroll checks. The no-owner list has 0 fields and height 0. The real persistent Chromium zoom test measures DPR 2 and checks both selections, not simulated CSS zoom. [Raw layout, notebook and actual run evidence](rendered.json).

| Viewport/theme | Prior field list | Compact fresh | Launched guard false | Regrouped guard false | No launched owner | Launch-wide details | Tasks |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 390-light | [Before](screens/before-fields-390-light.jpg) | [Fresh](screens/inspector-values-390-light.jpg) | [Guard false](screens/guard-390-light.jpg) | [1×4 guard](screens/regroup-guard-390-light.jpg) | [1×2 missing](screens/missing-390-light.jpg) | [Statistics](screens/missing-statistics-390-light.jpg) | [Tasks](screens/map-small-tasks-390-light.jpg) |
| 390-dark | [Before](screens/before-fields-390-dark.jpg) | [Fresh](screens/inspector-values-390-dark.jpg) | [Guard false](screens/guard-390-dark.jpg) | [1×4 guard](screens/regroup-guard-390-dark.jpg) | [1×2 missing](screens/missing-390-dark.jpg) | [Statistics](screens/missing-statistics-390-dark.jpg) | [Tasks](screens/map-small-tasks-390-dark.jpg) |
| 820-light | [Before](screens/before-fields-820-light.jpg) | [Fresh](screens/inspector-values-820-light.jpg) | [Guard false](screens/guard-820-light.jpg) | [1×4 guard](screens/regroup-guard-820-light.jpg) | [1×2 missing](screens/missing-820-light.jpg) | [Statistics](screens/missing-statistics-820-light.jpg) | [Tasks](screens/map-small-tasks-820-light.jpg) |
| 820-dark | [Before](screens/before-fields-820-dark.jpg) | [Fresh](screens/inspector-values-820-dark.jpg) | [Guard false](screens/guard-820-dark.jpg) | [1×4 guard](screens/regroup-guard-820-dark.jpg) | [1×2 missing](screens/missing-820-dark.jpg) | [Statistics](screens/missing-statistics-820-dark.jpg) | [Tasks](screens/map-small-tasks-820-dark.jpg) |

Native zoom: [guard light](screens/200-guard-light.jpg), [guard dark](screens/200-guard-dark.jpg), [missing light](screens/200-missing-light.jpg), [missing dark](screens/200-missing-dark.jpg). Baseline task comparisons: [390 light](screens/before-tasks-390-light.jpg), [820 dark](screens/before-tasks-820-dark.jpg). I personally inspected the fresh/changed phone and tablet captures and the native-zoom captures. No connectors were added or changed.

## Revalidation

- [Full clean npm test 103/103](npm-test.log), including all original assertions and new notebook/preview/owner checks. [Focused 10/10](focused.log), [native notebook and CPU-only PTX](native.log) all 39 exports / 17 kernels. Application and kernel source are unchanged after `4dd382a` except evidence-capture script and documentation.
- Actual GPGPU-Sim runs repeated: 2×2 `[11,22,33]`, 1×4 `[11,22,33]`, 1×2 `[11,22,0]`, missing-cancel `[11,22,0]`, missing sentinel `[11,22,-1]`, covered sentinel `[11,22,0]`. [Source, stdout, PTX](rendered.json); actual output from current source only. [Runner](runner.log). Browser exports verified for all six plus unsupported custom source. Failed-run interpretation gate rechecked.
- [Initial visual attempt](visual-initial.log) completed responsive matrix, all six actual runs and notebook checks, but native-zoom harness used `tap()` in a non-touch persistent context. Changed only the test harness to use pointer selection at actual zoom. The [second attempt](visual-matrix.log) again completed the matrix, six runs and seven exports and passed the first zoom theme, then found the persistent profile had saved the insufficient launch from the first theme (no global thread 3 on the second page). Added an explicit starter-launch restore between themes and a same-build `--zoom-only` continuation. [Final native-zoom run](visual.log) passed both themes and both focus states, retaining the exact same-build matrix/runs/notebooks. No application change.
- [Historical guide replay](guided-replay.log): all 96 records byte-identical to accepted ledger. [Actual offline upgrade](offline.json): legacy selection, custom source, prediction, prior stdout/notes, completion, Prepare/Undo and Restore/Undo, tiny actual offline run retained. All 42 media hashes unchanged; new inspector module retained and release precache delta +19,729 bytes vs original merged baseline.

### Reproduce

Use a clean checkout of the exact application revision and the prior reviewed build at `6bd3c5cb...` for before comparisons; use the original pinned merged baseline `edc7bb...` for the offline upgrade. Build each with `npm ci && npm run build`, then run:

```sh
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm test
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node --test tests/runner.test.mjs
python tests/test_notebooks.py
python scripts/check_native.py --ptx --cpu-only
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-93/review/inspect-review.mjs /tmp/review-rendered /path/to/prior-reviewed/dist /path/to/axe.min.js
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-93/offline.mjs /path/to/merged-baseline/dist dist /tmp/review-offline
GUIDE_EVIDENCE=file:///tmp/review-guide/ PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-45/run-guides.mjs
cmp docs/testing/issue-68/guided-runs-v2.jsonl /tmp/review-guide/guided-runs.jsonl
```

Physical devices, screen-reader speech, human audio, independent learner evaluation, native GPU/debugger/profiler and hardware performance remain unverified; touch emulated. Recommended Sol high variant/effort not verifiable in the session. No B/C code or infrastructure changes.
