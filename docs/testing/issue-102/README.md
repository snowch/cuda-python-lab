# Issue #102 — one experiment in Lesson 2

Scope: [#102](https://github.com/snowch/cuda-python-lab/issues/102), workstream A. Tested source commit `b3288c9c9bb35efe06720dd468c86230ebf22cd4`, baseline merged main `65ac22fd4308913b0a372187d58dd6e2197ed40d`. The previous accepted Lesson 2 screenshot comparator is a real retained build at `e4b22acdb8cd0a64320024af90e8ad68932906b8` (after #96, before #99). Its Lesson 2 mapper, inspector and fixture are unchanged by #99; the prior release ID is `38a02994a111fbec77c8132e0a8f3ed7893ad48e7f9a258bc5d8cebe862bf1b2`. Screenshot comparisons do not claim an exact rebuild of #99's merged head.

## Removed and retained

- Removed all three 32/33-element vector-add fixtures (`partial-32`, `partial-16`, `exact-32`), their generated source branches, obsolete `launch`, `owner`, `narrow` guided tasks and `launch16` edit, legacy selection/default, alternate launch select, old walkthrough/transcript export and resource label. Lesson 2 sole case is `three`, in index 0. The owner's no-existing-users decision explicitly removes the old index/slot compatibility contract; no data deletion or migration was added.
- Primary path is a single list with 2×2, 1×4 and 1×2 controls, explicit preview/apply, prediction, Run, actual Console comparison and optional sentinel diagnostic. No visible case chooser or duplicate guided-task navigation. The shared transactional preparation controller remains for apply/undo only, with no hidden task options. The optional notebook diagnostic repeats the actual edit sequence, not a second case.
- Same real kernel, fixture, source identity guard, model calculation, direct tile interaction, actual runner and observation report. Arbitrary edits withdraw the source-specific model and retain the editor, execution, recovery and observed report. No production GPU, simulator or timing change.
- Generic multi-case persistence, matching source/export, stale tab, transaction and preparation tests now use the existing Grid-stride lesson rather than the retired fixtures; the same independent assertions remain (including distinct short-case output). Lesson 2 directly exercises current prediction, restore/undo, custom source, actual runs, guard-false and no-owner cases. Historical evidence is untouched.

## Concept dependency / sentence and interaction review

Checked repository AGENTS.md, course design guide, Frontend Design (hierarchy, stable labeled controls, no ornamental UI) and Instructional Design (prerequisites, prediction, practice, evidence). The following first-use order is preserved, and the browser/narrative path exposes the whole core above optional diagnostics:

| Concept or action | Visible first preparation and application |
|---|---|
| One GPU thread, device input/output, host copy | Preceding Lesson 1 finishes the single 42-value store, copy and print. Lesson 2's opening sentence connects the one thread to three additions. |
| Block, grid, zero-based local coordinates | Opening model defines each before the 2×2 host launch; the arrays and n=3 are named. The learner can count four launched threads. |
| SM | The host launch and two compact possible SM placements precede index arithmetic. Caption says schematics, not observed placement/order, residency or physical cores. |
| Global index, x dimensions, `cuda.grid(1)` | Local 0 repeats across blocks; worked equation blockIdx.x × blockDim.x + threadIdx.x gives Block 1 Thread 0 = 2 before the shorthand is used. |
| Bounds guard vs missing owner | Four logical tiles and three destinations; thread 3 has a false guard, while index 2 of a 1×2 launch has no thread to evaluate it. Source and selected cell text distinguish the two. |
| Prediction/run/interpretation | Three sums and guard first, then regroup into 1×4, then 1×2. Each apply leaves a reversible previous program; the live question names actual launch and inputs, not a stale starter label. The Console explicitly compares each printed array and separately reports accepted functional launch dimensions. |
| Sentinel | Optional disclosure explains zero could be an unchanged initial value or a sum. Opposite input pair and -1 marker distinguish the cases, then adequate launch produces 0. |
| Native tool fields | Optional native note relates logical thread fields and launch dimensions to CUDA-GDB/Nsight Compute; no measured GPU timing, occupancy or placement claim. Notebook definitions precede the exported prediction and three distinct launch predictions. |

Lesson 1 is chronological (one Previous/Next pair and title/count below source); Lesson 2 has independent selectable thread/element relationships rather than chronological steps. Direct touch and keyboard selection produced no page jump, guard/read/store differences are adjacent, no new connectors. After the final run explanation the next lesson extends work to several indices per thread; no new prerequisite is assumed. Course outline and neighboring content are unchanged.

## Visual and real runs

`visual.mjs` uses Playwright Chromium and builds the comparison from the actual app and retained previous accepted Lesson 2. `rendered.json` includes ten viewport/theme combinations (320/390/820/1024/1440, both themes), true Chrome 200% native zoom in both themes, direct touch/arrow-key focus, no document overflow, min 44 CSS px tap targets, no label overflow, axe lab checks and six exact source/PTX/functional launch records. Personally reviewed before/current experiment at phone and tablet both themes, Lesson 1 worked example and current concept/source/guard/missing-owner shots, 200% and actual Console screenshots. The current course retains normal scrollable code areas; no new connectors. The fixed starter label and redundant selectors are gone, so the single prompt follows the active launch.

| Launch | Last input pair / initialization | Actual stdout |
|---|---|---|
| 2×2 | starter, 0 | [11, 22, 33] |
| 1×4 | starter, 0 | [11, 22, 33] |
| 1×2 | starter, 0 | [11, 22, 0] |
| 1×2 | opposite, 0 | [11, 22, 0] |
| 1×2 | opposite, -1 | [11, 22, -1] |
| 2×2 | opposite, -1 | [11, 22, 0] |

All six were actual GPGPU-Sim runs with source hashes, PTX and observed dimensions in the raw JSON. The functional launch report agrees with source-derived dimensions but does not prove numerical correctness or physical placement. Arbitrary source, custom multiple launches, zero launches, failure after launch and cancellation are covered in launch-observation/browser tests; the visual failed-source gate was also checked.

## Historical / current replay

Original 96 records remain immutable in issue-45; #68 replaced two grouped divergence records and #93 added four tiny records. Retirement removes three pristine legacy records and three legacy task records, leaving 90 unaffected historical records. The four current three-element records are replayed through visible buttons and exact current code instead of using a hidden task selector. Current contract: 94 records (36 pristine, 47 runnable task records, 11 source-reasoning records; 58 phases, 51 authored instruction numbers). CPU notebook checker explicitly asserts the exact retired keys, 41 distinct starting sources, all 47 runnable starts (21 have distinct targets), and the source hashes of retained archive runs. It does not silently discard unrelated historical results.

## Verification and limits

- [Notebook CPU check](notebook.log): 8 tests, all 36 exports valid, all task/source oracle checks.
- [Native/PTX check](native.log): 17 PTX kernels and native tile/fusion/debugging/compiler-lab kernels; CPU-only, no native GPU execution, timing or professional tools claimed.
- [Visual trace](visual.log) and [raw rendered data](rendered.json) with screenshots under [screens](screens/).
- Full suite, actual guide replay and newly downloaded offline browser run: see the corresponding raw logs and capture files (recorded below at completion).

Model recommendation Sol/high: this orchestration exposes GPT-6 family but exact deployed model variant/reasoning effort is not verifiable; no claim that the recommended configuration was used. No learning study or native hardware validation. No self-merge/approval; D owns review and exact-head CI gate.

### Completed runs

- `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm test`: [109/109 tests passed](npm-test.log), no failures, cancellations or skips. Iterative pre-final runs were stopped when the retired visibility gate or stale copy needed correction; final complete suite used the tested source commit above.
- [Real compiler/runner test](runner.log): 1/1 passed, actual edited Numba kernel in GPGPU-Sim.
- [Current real guide replay](guide.log), [94 raw records](guided-runs.jsonl) and [comparison](guide-comparison.json): all 90 retained source hashes, starting hashes and raw outputs match the previous #99 replay; all four tiny model source hashes match their #93 archive. No unchanged-suite claim. Run `python docs/testing/issue-102/compare.py` to reproduce the accounting.
- [Actual offline journey](offline.log), [raw outputs/launches/source/PTX/cache](offline.json), [real offline-exported notebook](offline-export.ipynb): installed the current build; 159 cached entries, including all 42 retained media files. Ran 2×2 and 1×2 offline, verified prior result after reload, preparation undo/redo, restore/undo, source and note after navigation, completion and unrelated Lesson 1 prediction. No obsolete-case migration testing (owner decision).
- [Context review](context.json) and [screens/context](screens/context/): course outline and next grid-stride lesson in both themes at 390/820. Reviewed actual rendered text and resources, no legacy controls in fresh Lesson 2, and next lesson's loop extends the same logical index relationship.
- [Tested release manifest](tested-release.json), 158 files. No active runtime reference to the retired case IDs or walkthrough title in built JS/HTML; DOM contains no starter or guide dropdown for Lesson 2. All 42 media and 14 runtime-file hashes match the accepted #99 prior tested release; the existing optional Appendix A 33-element bounds/debug examples are distinct from retired Lesson 2 fixtures and remain.

Reproduce from a clean checkout of the PR, whose application payload is identical to the tested source commit (evidence is committed separately):

```sh
export PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium
npm run build
npm test
npm run test:runner
python tests/test_notebooks.py
python scripts/check_native.py --ptx --cpu-only
GUIDE_EVIDENCE=file:///tmp/issue102-guide/ node docs/testing/issue-45/run-guides.mjs
node docs/testing/issue-102/visual.mjs /tmp/issue102-visual /path/to/retained-accepted-build /path/to/axe.min.js
node docs/testing/issue-102/offline.mjs /tmp/issue102-offline
node docs/testing/issue-102/context.mjs /tmp/issue102-context
```
