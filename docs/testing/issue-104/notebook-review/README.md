# #104 review finding 1 — current vector notebook identity

Reviewed head `e05bccb9e17ad211ac8dc3fb4c952ba9859f5c8d`, [D finding](https://github.com/snowch/cuda-python-lab/pull/113#issuecomment-7284358180). Corrected and actually tested application commit `be92717956d9fbb7c88a51be3c5bac7dc7064625`. No change to browser learning interactions, runner, kernel, reference model, native notebook assessment, fixture set, numbered authored tasks or other lessons. This is not the grid-stride T04 follow-up.

## Correction and evidence

Both current-export locations (first markdown and "Your exported program") explicitly identify the starter case/reference and case ID, followed by the current exported launch derived from the same **exact-source** recognition used for the prediction. A custom/unrecognized program says geometry is not inferred and asks the learner to inspect the actual source. No inferred dimensions are asserted from a regex or stale run. The fixed worked example, starter comparisons, exact exported Python, and unassessed custom objective are unchanged. Instructional-design/frontend guidance from repository instructions informs the wording: label the two sources of information directly, use the already taught block/thread vocabulary, no redundant visual control or new diagram. A short wording correction resolves the ambiguity; no new visual is needed.

| Actual browser download | Current line in both locations | Source identity |
|---|---|---|
| [Starter](downloads/starter-2x2.ipynb) | 2 blocks × 2 threads | Exact starter |
| [Regroup](downloads/regrouped-1x4.ipynb) | 1 block × 4 threads | Applied actual edit |
| [Insufficient](downloads/insufficient-1x2.ipynb) | 1 block × 2 threads | Applied actual edit |
| [Undo](downloads/undo-1x4.ipynb) | 1 block × 4 threads | Restored regrouped source |
| [Restore](downloads/restored-2x2.ipynb) | 2 blocks × 2 threads | Restored starter |
| [Unseen edit](downloads/unseen-1x1.ipynb) | 1 block × 1 thread | Actual manually edited Python, `kernel[1, 1]` |
| [Custom edit](downloads/custom-uninferred.ipynb) | Not inferred for custom Python | Actual `kernel[3, 1]` plus comment |

All seven were downloaded from the built application in actual Chromium 156.0.8078.79 / Playwright at 390 CSS px, touch-capable, using the expanded existing inspector test. Exact exported code, case ID and both headings asserted, authored cells unchanged. Personally inspected the [rendered current unseen prediction](downloads/unseen-current-page.jpg) and the actual Markdown/source in the new notebook. Earlier note remains saved as intentionally scoped earlier-run notes. [Raw CPU notebook validation](download-verification.log) confirms nbformat, compilable Python, exact field text, source digests, and neutral `unassessed` custom assessment when passed a supplied CPU reference array (not a GPU execution). The unit test exercises all 16 recognized programs plus two custom sources and compares every authored subsequent cell.

## Verification

- [Targeted suite](targeted.log): 15/15 passed (inspector, launch observations with real GPGPU-Sim executions, all browser-selected notebook exports, navigation and learner-work checks).
- [Native notebook checker](native-notebook.log): 8/8, 36/36 export schemas, 47 runnable starts and archived outputs; [CPU-only native/PTX](ptx.log) 17 course kernels plus other native labs.
- [Release comparison](release-comparison.json): 159/161 payload files byte-identical to the original tested application; only `notebook.mjs` and generated index identity change. No other lesson exporter output changed: separately compared all 35 non-vector starter exports structurally with the exact reviewed module. Earlier 38 runs, eight viewport/theme rows, true 200% zoom, offline and 112/112 full suite remain attributable to the original application commit; reuse those for unchanged browser interaction/runner payload, as D explicitly requested. No full matrix rerun or new physical GPU/native debugger/learner study claimed. Exact-head GitHub CI runs the full checks after push.
- Recommended Sol High for this correction; actual model/effort not independently verifiable. Original limitations remain, including the unrelated inherited singular/plural launch-observation label. No self-approval.

Reproduce from the repository root:
```sh
npm run build
CUDA104_NOTEBOOK_EVIDENCE=/tmp/issue104-review-downloads PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node --test --test-concurrency=1 --test-timeout=240000 tests/inspector.test.mjs tests/launch-observation.test.mjs tests/browser.test.mjs
python docs/testing/issue-104/notebook-review/verify-downloads.py
python tests/test_notebooks.py
python scripts/check_native.py --ptx --cpu-only
```
