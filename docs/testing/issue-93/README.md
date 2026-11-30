# P0 foundations: three-element runnable inspector

[Issue #93](https://github.com/snowch/cuda-python-lab/issues/93). Baseline merged main `edc7bb242f79de38cdc9598c6c2fe0364ddb0aec`. Application/test revision `34e26b9123a4d6325e70b083545deb5e84684a02` (evidence-only commit follows). The original vector kernel itself is unchanged.

## Prerequisite and first-use audit

Lesson 1 actually teaches CPU host, GPU device, a CUDA kernel called from `main()`, the launch `kernel[1, 1](out)`, a single thread, device array and copied output. The learner initially needs only Python functions, loops and arrays. The old Lesson 2 immediately showed the 33-element source and selected index 32, and its `cuda.grid(1)` explanation in `course.mjs` was suppressed. The necessary concepts now appear in the rendered `.inspector-foundations` before the actual worked kernel and direct selection. All the following sections are in normal reading flow, not closed disclosures.

| Dependency / first new concept | First visible explanation (in reading order) | First use / check |
| --- | --- | --- |
| One thread, one copy of kernel (recall Lesson 1) | “In Lesson 1, `kernel[1, 1](out)` ran one thread: one copy of the GPU function.” | Three independent additions need separate positions. |
| Block, grid and bracket notation, local numbering | “A block is a group of threads. The first number in the launch brackets counts blocks; the second counts threads per block. The grid is all the blocks in one launch.” Block/thread numbers start at zero; local numbers restart in each block. | Actual launch `kernel[2, 2](a, b, out, 3)`, 2 × 2 = 4 threads. |
| Launch arguments | Before the launch code, actual supplied a=[1,2,3], b=[10,20,30], out=[0,0,0]; the launch passes the device arrays and their length. | Read the same `kernel[2, 2](a, b, out, 3)` used by the actual editor. |
| SM, block assignment and residency | “The GPU contains streaming multiprocessors (SMs), hardware units that execute threads. Each block is assigned to one SM for execution.” Several resident blocks subject to resources; different times possible. | CPU host card plus two nested GPU/SM/block schematics. Both blocks on one SM or split, explicitly illustrative. No observed SM IDs, hardware core/lane count or ordering. |
| Why local numbers alone fail | “In the 2 × 2 starter, local thread 0 appears in both blocks. Using only its local number would make both work on position 0.” | Need unique zero-based index regardless of placement. |
| `cuda.blockIdx.x`, `cuda.blockDim.x`, `cuda.threadIdx.x` | The example uses only one direction, x, to number blocks and threads; definition list: block number, threads per block, thread number within block. | Count earlier blocks' threads plus local number; actual equivalent formula; Block 1 local 0 gives 1 × 2 + 0 = 2. |
| `cuda.grid(1)` | “CUDA provides cuda.grid(1) as shorthand for that calculation. The 1 means one-dimensional indexing (the x direction), not one thread or one block.” | Recognized source line, directly selectable logical thread and local values. |
| `i`, `n`, valid indices | The preceding launch arguments have already named actual input/output arrays. n is the number of elements; 0 through n−1 valid. | Four launched threads, only three destinations. Define bounds guard `if i < n:` before showing full worked kernel. |
| Guard, read, write, skip | “The test if i < n: (the bounds guard) allows only valid threads to read a[i] and b[i] and store their sum in out[i].” | Select global 2: local 0 in block 1, sum 3+30=33; select global 3: false, no reads/storage. What/Why and active source highlight. |
| Missing launched owner vs guard false | Change only grouping to 1 × 4, then insufficient launch 1 × 2. A missing writer never evaluates its guard. | Select index 2 with 1×2: no launched owner; model predicts unchanged 0. Actual Console checks both. |
| Sentinel (optional) | “Zero can be a correct sum or an unchanged initial value.” | Make last input pair cancel; compare zero vs −1 marker and sufficient coverage. |
| 3D tuple fields (optional) | Statistics disclosure explains x,y,z and unused dimension size 1 before displaying fields. | Kernel, Grid dimensions, Block dimensions, threads per block, total, in-bounds and skip counts. Source-derived only. |

The worked code is the actual selected program's kernel and launch; the full editor remains available. The small and legacy source gates recognize only authored exact variants. Numerical selection remains reversible and keyboard/touch; no forced jumps, no connectors. No exploration dropdown in the tiny launch selector (three direct buttons with explicit Apply); optional diagnostic controls and legacy cases/tasks do not dominate the core. Actual Console output and the source-derived interpretation are distinct and tied to exact source/case; failed/stale/custom runs cannot masquerade as observed debugger state.

Design review used the repository's [Frontend Design](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) and [Instructional Design](https://github.com/joelrkohlman/instructional-design/blob/main/SKILL.md) guidance (hierarchy/legibility, concrete prediction before feedback, simple authentic task and an explicit novice prerequisite map). [Persistent guide and tool mapping](../../course-design-guide.md#concept-dependencies-and-cuda-inspector); [versioned official NVIDIA docs checked](tool-docs.md). The first reusable module provides normalized source-derived launch fields and logical focus; runner-observed metadata and explicit instrumented per-thread diagnostic would be a separately scoped follow-up, not a fabricated observation. C owns timing research. Optional native tools are not required; no GPU/profiler availability claim for Jetson/ARM64.

Lesson 3 previously used a remainder expression before clearly defining `cuda.gridDim.x` because its intro was suppressed. Bounded transition now recalls `cuda.grid(1)`, defines block count and threads per block before their product and the loop stride. Further priority findings for the architect: the 35-element Lesson 3 still begins with a larger map (P1, consider a short genuine example), and later lessons need individual first-use audits, not a mass dashboard migration (P1 per lesson). No other lesson rewritten.

## Actual runs

The core starts at index slot 3 (`three`), appending rather than reordering `partial-32`, `partial-16`, `exact-32` slots 0–2. New learners default to three; explicit saved selections and prior legacy work with no explicit selection keep the old case. All original case labels, fixtures, kernel and task IDs are unchanged. Browser primary tasks and notebook authored tasks now begin with the tiny program, with legacy tasks clearly labeled. The supplement [tiny-runs.jsonl](tiny-runs.jsonl) records the three actual core results (starter reused for pristine and starter task), not a rewritten history. [Actual source, stdout and PTX for all six runs](rendered.json). The final exact application verifies unknown, failed and stale result gates; [raw earlier UI-only revision failure evidence](failure-prior-ui-revision.json) and [failure screenshot](screens/failed-console-prior-ui-revision.jpg) show stale stdout retained without interpretation followed by syntax error.

| Launch and inputs | Expected and actual output | Explanation |
| --- | --- | --- |
| 2 × 2, positive sums | [11,22,33] | indices 0–2 write; index 3 skips |
| 1 × 4, positive sums | [11,22,33] | same global indices regrouped |
| 1 × 2, positive sums | [11,22,0] | index 2 has no launched owner |
| 1 × 2, last pair cancels, initial zero | [11,22,0] | zero masks the missing write |
| 1 × 2, last pair cancels, initial −1 | [11,22,−1] | missing write exposed |
| 2 × 2, last pair cancels, initial −1 | [11,22,0] | sufficient coverage writes zero |

## Rendered evidence

[Raw geometry, viewport/theme matrix and exact runs](rendered.json). Chromium 156 / Playwright: 320, 390, 820, 1024, 1440 CSS pixels both themes, reduced motion, emulated touch, keyboard selection, local focus/scroll, minimum 44px targets, root and label fit, axe checks, actual 200% zoom. The source is the recognized open program, not observed instruction stepping. I personally inspected screenshots for 390/820 in both themes, including baseline and Lesson 1. No connector geometry required because the physical schematic uses nested containers, not arrows.

| Size/theme | Before | Lesson 1 final | Intro | Possible placement | Worked source | Logical map | Local values | Run task |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 390-light | [Before](screens/before-390-light.jpg) | [Reference](screens/lesson1-390-light.jpg) | [Opening](screens/trace-title-390-light.jpg) | [Placement](screens/inspector-placement-390-light.jpg) | [Code](screens/map-code-390-light.jpg) | [Map](screens/map-blocks-390-light.jpg) | [Values](screens/inspector-values-390-light.jpg) | [Task](screens/map-small-tasks-390-light.jpg) |
| 390-dark | [Before](screens/before-390-dark.jpg) | [Reference](screens/lesson1-390-dark.jpg) | [Opening](screens/trace-title-390-dark.jpg) | [Placement](screens/inspector-placement-390-dark.jpg) | [Code](screens/map-code-390-dark.jpg) | [Map](screens/map-blocks-390-dark.jpg) | [Values](screens/inspector-values-390-dark.jpg) | [Task](screens/map-small-tasks-390-dark.jpg) |
| 820-light | [Before](screens/before-820-light.jpg) | [Reference](screens/lesson1-820-light.jpg) | [Opening](screens/trace-title-820-light.jpg) | [Placement](screens/inspector-placement-820-light.jpg) | [Code](screens/map-code-820-light.jpg) | [Map](screens/map-blocks-820-light.jpg) | [Values](screens/inspector-values-820-light.jpg) | [Task](screens/map-small-tasks-820-light.jpg) |
| 820-dark | [Before](screens/before-820-dark.jpg) | [Reference](screens/lesson1-820-dark.jpg) | [Opening](screens/trace-title-820-dark.jpg) | [Placement](screens/inspector-placement-820-dark.jpg) | [Code](screens/map-code-820-dark.jpg) | [Map](screens/map-blocks-820-dark.jpg) | [Values](screens/inspector-values-820-dark.jpg) | [Task](screens/map-small-tasks-820-dark.jpg) |

[Guard false](screens/guard-390-light.jpg) · [Missing owner](screens/missing-820-dark.jpg) · [200% light](screens/200-light.jpg) · [200% dark](screens/200-dark.jpg) · [Starter Console](screens/console-starter.jpg) · [Regroup Console](screens/console-regroup.jpg) · [Insufficient Console](screens/console-insufficient.jpg) · [Sentinel missing](screens/console-sentinel-missing.jpg) · [Sentinel covered](screens/console-sentinel-covered.jpg).

## Regression and offline


The four actual continuous journeys start at Lesson 1 final result, follow the next-lesson link, select thread 2, inspect dimensions, enter a prediction and run the tiny starter. [Journey data](journey.json), [390 light](screens/journey-console-390-light.jpg), [390 dark](screens/journey-console-390-dark.jpg), [820 light](screens/journey-console-820-light.jpg), [820 dark](screens/journey-console-820-dark.jpg); representative [CPU/GPU](screens/host-820-light.jpg) and [Launch Statistics](screens/stats-390-dark.jpg). At 200% browser zoom the measured CSS root width was 720 at DPR 2. The initial headless surface screenshots were blank; the final verifier captures via Chromium CDP `Page.captureScreenshot` (`fromSurface:false`, fixed 1440×960 window and disabled GPU rendering), inspected both nonblank screenshots. This changes only evidence capture, not application code or zoom.

The exact merged-main offline upgrade preserved `partial-16` selected case, all 33 printed sums, saved custom source with shape print, prediction, completion, prior result identity, prepare/undo, restore/undo, and switching to the tiny case. The tiny real offline run produced [11,22,33], the tiny note/result survived restart, and the legacy draft and note reopened unchanged. The one new inspector module is cached, all 42 media hashes unchanged; release precache grew 17,747 bytes (57,494,137 → 57,511,884). [Offline raw record](offline.json), [saved legacy draft](screens/old-draft-after-upgrade.jpg), [tiny offline Console](screens/tiny-offline.jpg).

The historical 96-record replay was byte-identical (SHA256 `4682b8e9de6fdd35bc809546c6524d7d412971612212080575403bd04626f3cc`); the original cases and tasks were explicitly replayed, and the new tiny evidence remains separate. The notebook checker validated all 39 exports, 42 distinct starting sources and 49 runnable targets using genuine archived results; CPU-only cross-compilation checked 17 kernels and included existing native investigations. [Native](native.log) · [Historical replay](guided-replay.log) · [Runner](runner.log).

Follow-up scope for the architect (not necessary for P0): capture successful kernel name, normalized grid/block dimensions and launch index at the existing device launch boundary, bind records to exact run/source/case, and test multiple launches, arbitrary source edits, failure and stale results. A separately selected diagnostic variant could write one row per launched logical thread with block/local/global/guard values and copy it back; verify actual stdout and use Apply/Undo. Neither is claimed in this PR; no hidden modification to learner programs. C's validated timing counters are a separate workstream.


The clean final application/test revision passed **102/102** in [full npm test](npm-test.log), and [runner](runner.log) passed the real compiled-program suite (including the new tiny fixture and all legacy cases). An earlier full run was 101/102: the legacy full-history regression seeded raw v1 data after a case-selection transaction, so it did not exercise a genuinely full checkpoint. The test now seeds the legacy case and history before the first transaction and retains all original assertions plus a check of the seeded history. [Original failure](npm-test-initial.log), [isolated reproduction](history-reproduction.log), [corrected recheck](history-recheck.log). The earlier runner attempted case slot 0 without explicitly selecting it and hit the new default (3 rather than 33 elements); the runner now explicitly selects every multi-case slot, not fewer cases. [Initial runner failure](runner-initial.log), [recheck](runner-recheck.log). The final suite and runner both passed after these test-fixture corrections; no assertions were weakened. Archived logs normalize ANSI presentation and trailing whitespace only.

## Reproduction and limitations

```sh
# Build the pinned baseline in a clean checkout first, then build this revision.
npm ci
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm test
# Same clean build, runner half of npm run test:runner (no concurrent rebuild):
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node --test tests/runner.test.mjs
python tests/test_notebooks.py
python scripts/check_native.py --ptx --cpu-only
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-93/inspect.mjs /tmp/inspector-rendered /path/to/baseline/dist /path/to/axe.min.js
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-93/journey.mjs /tmp/inspector-rendered
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-93/offline.mjs /path/to/baseline/dist dist /tmp/inspector-offline
GUIDE_EVIDENCE=file:///tmp/inspector-guides/ PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-45/run-guides.mjs
cmp docs/testing/issue-68/guided-runs-v2.jsonl /tmp/inspector-guides/guided-runs.jsonl
```

Physical devices, screen-reader speech, human audio review, independent learner evaluation, native GPU execution/debugging/profiling and hardware performance remain unverified. Touch is emulated. Neither native nor timing counters are inferred from functional execution. The recommended GPT-6.2 Astra High configuration was not verifiable in this session.

## Independent review correction

See [review response and refreshed acceptance evidence](review/README.md) for the notebook prerequisite ordering, explicit Apply sequence, compact truthful inspector, and exact revised application verification.
