# Shared-memory reduction trace (issue #70)

[Specification](https://github.com/snowch/cuda-python-lab/issues/70). Verified merged-main baseline `c8c24d63a238a8ff21adfb344ab271a28dc3dac5` (approved [PR #69](https://github.com/snowch/cuda-python-lab/pull/69), including [PR #67](https://github.com/snowch/cuda-python-lab/pull/67)). Production commit `3326866bad07a20ee0bce0d65b6ac3b27a99b5d8`.

## Initial barrier definition

The corrected Initial barrier step explains what allows work to proceed. A thread at `cuda.syncthreads()` waits for all threads in its block. After they arrive, threads in that block can see the earlier shared-memory writes and read their partner’s starting value. The explanation identifies padded and non-adding lanes as participants and states that each block has its own barrier. [Review finding](https://github.com/snowch/cuda-python-lab/pull/71#issuecomment-7253728825)

| Viewport | Light | Dark |
| --- | --- | --- |
| 390px | [Initial barrier](screens/390-light-barrier-review.jpg) | [Initial barrier](screens/390-dark-barrier-review.jpg) |
| 820px | [Initial barrier](screens/820-light-barrier-review.jpg) | [Initial barrier](screens/820-dark-barrier-review.jpg) |

These captures and the new regression use commit `4867c4bfcb4cad77025f5f7937f44f72b058aa57`. I inspected all four captures and confirmed that the highlighted call and both parts of the explanation fit in view. Chromium checked the visible definition at the initial barrier for each case across all ten viewport and theme combinations. The focused regression also checks the partner read and distinguishes the two barrier sites. The three starter runs reproduced the accepted partials and the 200% zoom checks passed. [Focused regression](barrier-review-focused.log) · [Rendered measurements and simulator output](barrier-review-rendered.json) · [Runner](barrier-review-runner.log) · [Notebook and PTX](barrier-review-native.log)

The original acceptance evidence follows.

## Learning and design review

The previous static diagram ended with “One sum 36 → out[0]” for the first block. The old prediction asked which lane reads scratch[5] and why the first barrier matters. The updated lesson gives that reasoning a concrete working model: a learner follows one block's independent scratch array, chooses any slot, and sees the actual source operation and original input indices. The first-partner question appears before the optional answer and before any slot receives a value. The separate saved prediction asks for the block partials and CPU sum directly beside Run. The complete editable Python, original three case IDs and host programs, kernel, existing guided tasks, native investigation, and notebook execution contracts are retained.

Reviewed the course outline, divergence, reduction and histogram in the built course. Applied the repository-linked Frontend Design and Instructional Design guidance (local copies already consulted for earlier lessons) and the shared course design guide. Reused the Lesson 1 typography, source highlight, What/Why, bordered diagram, and local Previous/Next and step count. The chronological dependency between a load, each barrier, each add and the final store warrants the step pair; a second navigation scheme or per-slot dropdown would duplicate the direct selection. Each slot has a number, current value and textual role, with a distinct selected outline and partner outline. The unchanged high slots are labeled Keep, zero loads are labeled Zero pad and every barrier participant is labeled Barrier. Unused capacity is explicitly identified. No connectors were added.

The source trace is restricted to the byte-exact current starter. It models phase snapshots and never implies a shared phase across blocks on hardware. The real simulator runs the editor source independently. A custom program can run and export, but the starter-specific trace and interpretation withdraw until the starter is explicitly restored or prepared.

### Phase coverage

| Phase | Evidence |
| --- | --- |
| Reserve scratch | [Unset slots and source](screens/820-light-full-16-allocate-code.jpg). No defined value yet; 24 unused slots in an eight-thread block. |
| Load | [Full block](screens/820-dark-full-16-load-code.jpg), [partial Block 2](screens/390-dark-tail-19-load-slots.jpg), [32-thread tail](screens/820-light-wide-39-load-code.jpg). Input indices 16–18 load 17, 18, 19 and the other five lanes load zero; the wide tail has seven values and 25 zero loads. |
| Initial barrier | [All eight lanes](screens/820-light-full-16-first-barrier-code.jpg), [tail barrier](screens/390-light-tail-19-first-barrier-slots.jpg). The first barrier is the unconditional line after the load. |
| Add | [Distance 4, Lane 1 reads 2 and 6, writes 8](screens/820-dark-full-16-add-code.jpg), [phone source](screens/390-light-full-16-add-code.jpg), [phone slot inspection](screens/390-light-full-16-add-slots.jpg). Pre-stage operands and the source partner are identified. Non-adding slots retain their values. |
| Post-add barrier | [Distance 4](screens/820-dark-full-16-post-add-barrier-code.jpg), [tail](screens/820-dark-tail-19-post-add-barrier-code.jpg), [distance 16](screens/820-dark-wide-39-post-add-barrier-code.jpg). Every lane reaches the unconditional barrier inside the loop, including lanes that load zero and lanes outside the active add set. The final distance still executes this barrier. |
| Store and provenance | [Full partials](screens/820-light-full-16-store-code.jpg), [tail Lane 0 writes 54 with original indices 16–18](screens/390-dark-lane-zero-store.jpg), [wide Block 0 Lane 0 with all 32 indices](screens/820-light-lane-zero-store.jpg), [wide partials 528 and 252 vs CPU 780](screens/820-light-wide-39-store-code.jpg). Only Lane 0 stores per block. A second kernel launch over partials or other global coordination is needed for a GPU-wide total. The lesson leaves the actual implementation of that next launch for the later milestone. |

The unit regression uses the independent arithmetic property of the halving tree: a slot last written at distance d contains its lane plus successive multiples of d within its own block, excluding indices beyond the input. It checks every slot and original index across every stage of all three fixtures. It also checks both pre-step operands, non-adding slot retention, every barrier participant, the known independent partials and totals, and rejects non-power-of-two, oversized and multidimensional launches. [Regression code](../../../tests/reduction.test.mjs) · [Focused result](focused.log).

## Rendered interaction and accessibility

The comparisons below assemble unmodified viewport captures from the same Chromium run of Lesson 1, previous reduction and updated reduction at distance 4. The full page captures carry the visible exercise, editor, prediction and result region. The phone trace has an additional slot-centered view because the source and all lanes cannot fit together in one portrait viewport. The worked source scrolls locally when the active statement changes. The stepper stays with the diagram while it scrolls. Selecting an in-view object or changing phases keeps the page position. The shared selection controller keeps arrow-key focus visible.

| Viewport | Light | Dark |
| --- | --- | --- |
| 390 | [Comparison](screens/390-light-comparison.jpg) · [Full lesson](screens/390-light-after-page.jpg) · [Wide case](screens/390-light-wide-page.jpg) | [Comparison](screens/390-dark-comparison.jpg) · [Full lesson](screens/390-dark-after-page.jpg) · [Wide case](screens/390-dark-wide-page.jpg) |
| 820 | [Comparison](screens/820-light-comparison.jpg) · [Full lesson](screens/820-light-after-page.jpg) · [Wide case](screens/820-light-wide-page.jpg) | [Comparison](screens/820-dark-comparison.jpg) · [Full lesson](screens/820-dark-after-page.jpg) · [Wide case](screens/820-dark-wide-page.jpg) |

[Course outline](screens/outline.jpg) · [Adjacent lessons](screens/adjacent-lessons.jpg) · [Question first](screens/390-light-prediction.jpg) · [Optional answer](screens/390-dark-prediction-revealed.jpg) · [Wide answer](screens/820-light-prediction-revealed.jpg) · [Output prediction beside Run, 390](screens/390-light-output-predict.jpg) · [820 dark](screens/820-dark-output-predict.jpg) · [All three visible experiments](screens/390-light-experiment.jpg).

Chromium 159.0.8154.6 with Playwright ran every stage of all three cases at 320, 390, 820, 1024 and 1440 CSS pixels in both light and dark themes, reduced motion enabled. At each forward step the active source fit inside its own code region, tile content fit inside its controls, slots kept their positions, and keyboard focus and root scroll stayed unchanged after focusing the step button. Direct touch selection of a non-first lane and block retained position and scroll. Keyboard case changes kept root scroll/focus and reset the optional answer. Keyboard arrows moved focus to the inspected slot. An additional reverse traversal verified 9 steps in the tail at 390 dark and 13 in the wide case at 820 light with no root scroll or slot movement. The recorded journeys had zero root overflow and zero axe WCAG 2.0/2.1 A/AA violations in their final states. All slot buttons measured at least 44 × 44 CSS px. [Measurements and exact-run results](rendered.json) · [Harness](inspect.mjs) · [Visual run log](visual.log).

Native 200% Chromium zoom in a 1440-wide window yielded 720 CSS px and DPR 2 in both themes, with no root overflow and working keyboard selection. [Light](screens/200-percent-light.jpg) · [Dark](screens/200-percent-dark.jpg). Inspected actual rendered comparisons, both barriers, addition and final values, the partial block, the 32-lane phone/touch layout, and the Console. Early 320px inspection exposed wrapped lane labels overlapping tiles, and axe exposed a visible-label/accessibility-name mismatch. Shortened the displayed slot number and role, reserved a stable tile height, and included all visible labels in accessible names. Rechecked the final screenshots and geometry. The 320px grid remains vertically scrollable, with no overlapping labels or horizontal page overflow. [320px tail](screens/320-light-wide-39-load-grid.jpg) · [390px tail](screens/390-dark-wide-39-load-grid.jpg). Capture waits two paint frames after scrolling to retain the source highlight in the screenshot.

## Actual simulator, notebook and offline evidence

The visual harness ran all three starters through the actual browser compiler and GPGPU-Sim. The independent expected values were computed from the arithmetic-series formula for each block, and the actual stdout array was compared element by element. The interpretation identifies the independent CPU reference and the CPU overall total separately from the block partials. Full source, stdout, emitted PTX and interpretation are recorded for every case in [rendered.json](rendered.json). Rechecked each archived source against its exact starter, all printed values against the independent arithmetic-series formula, and the actual PTX contains bar.sync in every case. Functional output and a compiled barrier instruction establish neither synchronization safety for arbitrary edits nor native hardware performance.

| Case | Actual printed block partials | CPU overall reference | Console |
| --- | --- | --- | --- |
| 16 values, 8 threads | 36, 100 | 136 | [Actual run](screens/390-light-full-16-console.jpg) |
| 19 values, 8 threads | 36, 100, 54 | 190 | [Actual run](screens/390-light-tail-19-console.jpg) |
| 39 values, 32 threads | 528, 252 | 780 | [Actual run](screens/390-light-wide-39-console.jpg) |

The focused browser regression ran a comment-edited kernel through the actual simulator while the trace and starter interpretation remained withdrawn, and downloaded a notebook containing that exact edited program. It verified stale output before the run, per-case notes, explicit guided preparation and Undo. No missing-barrier kernel was launched as a browser demonstration. A successful functional result alone would not establish synchronization safety. The native Compute Sanitizer investigation remains available.

The complete authored guide replay completed all 38 pristine cases and 51 numbered instructions; all 96 result/reasoning records match the versioned #68 ledger byte for byte. The replay opens the existing optional task panel for reduction, leaving every source, expected result, task action and historical evidence unchanged. [Replay log](guided-replay.log).

The actual merged-main offline upgrade started with the 19-value case and a saved host edit printing the CPU sum, an explicit note, completion, selected case and real stdout. Installed and ran the old version offline, downloaded the current release, confirmed the old version remained in use, and explicitly restarted offline. All saved work and prior stdout were preserved byte for byte. The custom trace withdrew. Prepare and Undo restored the exact previous program and output; Restore and Undo restore did the same. A fresh starter run offline printed 36, 100, 54 and matched CPU 190. All 42 existing media files remained byte-identical and cached. The original reduction recording focuses on the first addition in an eight-thread block; the label now describes this scope. The same caption played on both releases at a cue timestamp. An initial seek at 10 seconds fell in a deliberate caption pause; reran at the active 14-second cue and passed. [Offline evidence](offline.json) · [Log](offline.log) · [Saved draft](screens/old-draft-after-upgrade.jpg) · [Actual new offline run](screens/new-starter-offline.jpg).

The first full suite passed 74/75 and failed the old static-excerpt expectation for reduction. Commit `5a7d3ccd25c51fadb9ed37837f96e60c54fc889a` replaces that assertion with an exact comparison of the full worked kernel and launch for each of the three cases, preserving the notebook export checks. It also corrects the caption seek in the offline harness. The released assets compare byte for byte with the tested production build except for the generated commit and release metadata in HTML. [Initial regression log](npm-test-initial.log). Full `npm test` rerun passed 75/75 with zero failures or skips. Actual runner integration passed 1/1 across all 17 lessons. Native CPU notebook tests passed 8/8 including all 38 exports, all applicable task contracts and archived simulator observations. CPU-only PTX cross-compilation verified 17 kernels plus the native investigations and compiler lab. [Full regression](npm-test.log) · [Runner](runner.log) · [Notebook and PTX](native.log).

## Reproduction and limits

Use `npm ci`, `npm test`, `npm run test:runner`, and the repository's pinned native requirements. Build the merged-main SHA separately for the comparison/upgrade harness. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to the installed Chromium binary for native zoom.

```sh
node docs/testing/issue-70/inspect.mjs /tmp/reduction-rendered /path/to/axe.min.js /path/to/old/dist
node docs/testing/issue-70/offline.mjs /path/to/old/dist dist /tmp/reduction-offline
GUIDE_EVIDENCE=file:///tmp/reduction-replay/ node docs/testing/issue-45/run-guides.mjs
cmp docs/testing/issue-68/guided-runs-v2.jsonl /tmp/reduction-replay/guided-runs.jsonl
python tests/test_notebooks.py
python scripts/check_native.py --ptx --cpu-only
```

Physical-device and screen-reader speech testing, human listening review, formal learner validation, and native NVIDIA GPU execution and timing remain unverified. The model represents source-level block-local snapshots, and the actual runner establishes the numerical functional result. The issue recommends GPT-6.2 Astra with high effort. The environment does not expose a verifiable model or reasoning configuration. Independent review and final-head CI are required.
