# Issue #66: direct manipulation and the Lesson 1 reference gate

[Specification](https://github.com/snowch/cuda-python-lab/issues/66) · [Implementation PR #67](https://github.com/snowch/cuda-python-lab/pull/67)

Baseline: merged main `6607ddaf82a7abbb861862fd29d1d7145a27c661` (including #65). Final production source: [`a9e9a05df56d595b5c9769e6ddcaee3d211b3574`](https://github.com/snowch/cuda-python-lab/commit/a9e9a05df56d595b5c9769e6ddcaee3d211b3574). Evidence-only commits do not alter the production modules. The old and new releases were built separately from clean source. Lesson 1 is the actual merged implementation, not a mock-up.

## Design review and justified deviations

- Vector addition is a spatial relationship, not a chronological sequence. The old stepper, thread/index dropdowns, separate source/prediction/Console detours and hidden mandatory investigation are gone. Every launched thread and every output element is an actual native button. The highlighted source distinguishes a launched owner, a guard-false thread and an index with no owner. Local and global indices, the equation, guard, both input values and output state are text, not color-only signals. Keep the compact actual kernel and launch excerpt in the walkthrough; the complete editable Python remains below. No artificial Previous/Next pair is needed for a fixed map.
- Grid-stride retains a real sequence: start, each loop visit, and termination. The local Previous/Next title/count strip directly below worked code uses the Lesson 1 style. The highlighted set is the whole selected thread's trail; the underlined tile is the current visit. Reverse selection is a different view of the **same** relationship and highlights every owner. The stepper is disabled on a reverse selection until a learner chooses a thread to follow. Dashed and labeled visit multiplicities separate overlap from execution order. The distinct atomic counter remains necessary to expose overlapping writes that identical multiplication values can conceal.
- Transfers applies the same worked-code/toolbar/What/Why pattern with the complete starter source. The local editor scrolls to show the entire active statement; source lines wrap instead of clipping. Named host/device allocation slots reserve their positions even before allocation, making growth and copies visible. Both active endpoints and explicit directional text identify source/destination and requested bytes. No drawn arrows cross labels; these three lessons do not introduce connector geometry. The existing Lesson 1 connector test remains unchanged. CPU and GPU placement is deliberately logical; neither the array payload nor the source-level read/write count is a measurement of physical memory traffic. The walkthrough is explicitly the starter, not a claim about arbitrary edited Python.
- At 320 and 390 pixels, the reading order is single-column and all direct tiles wrap into full-size rows. At 820 and wider, paired maps let a learner compare owners and indices without moving between menus; CPU and GPU panels sit side by side. The increased vertical space at phone width is deliberate: 64 appropriately sized thread buttons are meaningful teaching content, not a compressed decorative strip. It is not necessary to shrink targets to match the old page length. Secondary guided-task selection, preparation, undo and recovery remain disclosures; core tasks, parameters, preview, prediction, editor and results stay in the reading flow. The three existing recording decisions are unchanged.
- Local feedback uses the existing source- and case-bound simulator result. No modeled intermediate state is labeled as actual hardware execution. Arbitrary source outside known models withdraws the map; it remains editable/runnable/exportable. Changes to a shared kernel are disclosed, confirmed saves gate Apply, and prior program/notes remain recoverable. A stale or failed run cannot certify the newly edited program. The normal local Console interpretation keeps its evidence source visible.

The cross-lesson gate is recorded permanently in [AGENTS.md](../../../AGENTS.md) and [the design guide](../../course-design-guide.md): rendered direct manipulation, single navigation scheme, exact Lesson 1 comparisons in both themes, whole learner journey, geometry, stable focus/scroll and explicit deviations.

## Rendered acceptance evidence

Chromium 159.0.8154.6 / Playwright, 320, 390, 820, 1024 and 1440 CSS px, light and dark. [Rendered check records](rendered.json) contain 30 lesson/size/theme checks including zero WCAG 2.0/2.1 A/AA axe violations and six native-browser zoom checks (200%, viewport 720 CSS px, device pixel ratio 2). The harness uses actual `touchscreen.tap`, keyboard arrow/Enter, and a change to the browser's **native** zoom setting, not CSS magnification. I inspected complete pages and the interaction/Console screenshots against Lesson 1, not merely the automation assertions.

| Width | Full before/after pages and interaction/state images (both themes) |
| --- | --- |
| 320 | [ZIP](screens/320-before-after.zip) |
| 390 | [ZIP](screens/390-before-after.zip) · [light comparison](screens/390-light-page-comparison.jpg) · [dark comparison](screens/390-dark-page-comparison.jpg) |
| 820 | [ZIP](screens/820-before-after.zip) · [light comparison](screens/820-light-page-comparison.jpg) · [dark comparison](screens/820-dark-page-comparison.jpg) |
| 1024 | [ZIP](screens/1024-before-after.zip) |
| 1440 | [ZIP](screens/1440-before-after.zip) |
| native 200% | [ZIP](screens/200-percent.zip) · [keyboard focus](screens/200-percent-dark-grid-stride.jpg) |

Selected evidence for faster review: [tablet vector direct relationship](screens/820-light-vector-add-interaction.jpg), [uncovered sentinel](screens/390-dark-vector-add-uncovered.jpg), [tablet reverse selection highlights both owners](screens/820-dark-grid-stride-overlap.jpg), [tablet transfer copy-back slots](screens/820-dark-transfers-copy-back.jpg), [320px copy-back](screens/320-light-transfers-copy-back.jpg), [desktop allocations](screens/1440-light-transfers-allocation.jpg). The tablet walkthrough actually taps several non-first threads and several array indices without opening a menu or changing the scroll position on touch; index 7 in the faulty stride highlights globals 3 **and** 7. Arrow navigation preserves the focused tile, and the geometry test deliberately places the next target behind the sticky toolbar and checks keyboard navigation reveals it. The archives contain 74 full-page screenshots and 167 interaction/state screenshots, plus six native-zoom snapshots. The 100 transfer states (two cases, ten stages, five widths) verify complete active statements, no horizontal clipping, invariant allocation-slot geometry and no root scroll change when stepping. The later accessibility fixes corrected visible-label spacing and the Previous button's accessible name; an initial scan found failures, not a pass. Scroll anchoring and sticky focus were also corrected after testing.

## Actual execution evidence

All original numerical oracles and ledgers are retained. Replays were executed using the bundled compiler and GPGPU-Sim (not a substituted NumPy or simulated stdout implementation). `cmp` against the checked-in ledgers returned exit code 0 for **all four** replay files.

| Experiment | Actual replay | Evidence |
| --- | ---: | --- |
| Vector-add (including exact fit, both larger launches, missing write, opposite inputs and sentinel comparisons) | 28 | [New ledger](vector-replay.json), [log](logs/cuda66-vector-runs.log), [actual sentinel console](screens/390-light-vector-add-console.jpg) |
| Grid-stride, including correct/faulty stride, both cases and distinct atomic diagnostic | 30 | [New ledger](grid-stride-replay.json), [log](logs/cuda66-stride-runs.log), [actual atomic console](screens/390-light-grid-stride-console.jpg) |
| Transfers, two sizes and repeat policies | 16 | [New ledger](transfers-replay.json), [log](logs/cuda66-transfer-runs.log), [actual repeated-copy console](screens/390-light-transfers-console.jpg) |
| Whole course guided replay (38 pristine cases, 51 authored instructions, 96 records) | 96 | [New ledger](guided-runs.jsonl), [log](logs/cuda66-replay.log); SHA-256 `75afe1df75b14f7115c9b5e99924c94780c0d879ec216fa87166d196b31afc4f` matches the original |

The final visual harness also ran all three primary experiments on actual final production source: 1×32 with opposite last inputs and initial −1 prints `out[32] = -1`; 2×4 with stride 4 and atomic diagnostic prints count 2 at index 7; two 33-element repeated-copy launches print `logical bytes = 528 264`, with the correct affine array. No inferred hardware timing is reported. Initial full replays used source `b243332b42b85596870c90f2d4559f0bdc3a1d43` before purely presentational accessibility/focus corrections. The compiler, fixtures, model arithmetic, learner storage and notebook generators did not change between that revision and final production source. The final visual script repeats these representative executions.

## Regression and persistence

- [Complete final-source npm regression suite](logs/full-regression.log): 71/71 passed with the `npm test` build and identical `node --test --test-concurrency=1 --test-timeout=180000` suite list on a separate clean checkout of `a9e9a05df56d595b5c9769e6ddcaee3d211b3574`. An intermediate run against the older `b4a0304` build deliberately exposed the new keyboard-focus regression; it did not pass. The final clean checkout includes the correction and the unchanged new assertion, and all 71 tests pass.

- [Focused final regression](logs/cuda66-focus-check.log): 9 tests passed, including new sticky focus and transfer geometry assertions. The broader first attempt exposed a hidden guided-task test that still selected a now-disclosed control without opening it. It was updated to open the actual visible disclosure; every contention, denied save, Undo, reload, preservation and recovery assertion was retained. [Targeted corrected test](logs/cuda66-guided-final.log) passed.
- [Runner regression](logs/cuda66-runner.log): 1/1 actual runner integration test passed over all 17 lessons on final production source `a9e9a05df56d595b5c9769e6ddcaee3d211b3574`.
- [Native notebook checks](logs/cuda66-notebooks.log): 8/8 tests, 38/38 exports verified with nbformat, 40 distinct starting sources and the independent CPU oracle. [PTX](logs/cuda66-ptx.log): 17 kernels plus native labs and compiler lab verified through CPU-only cross-compilation. These are not physical-GPU runs. These native tests ran during the initial replay revision; no native source changed.
- [Three-tab offline upgrade](offline.json), [log](logs/cuda66-offline.log): all three edited source files, predictions, selected cases and completion survived explicit offline restart; the old release stayed pinned until restart; actual old and new offline stdout matched. All 42 media assets retained, transfer video caption played on both releases, and a clean install ran the sentinel case offline. This harness passed both on `b4a0304b46f1c915ef00afa576877e57678a191c` and on final production source `a9e9a05df56d595b5c9769e6ddcaee3d211b3574`; the saved evidence is from the latter.

## Reproduction

From a clean checkout: `npm ci`, `npm run build`, `npm test`, `npm run test:runner`. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to the installed Playwright Chromium executable (also used for the native zoom check). Use the native environment pinned by the repository/CI for `python tests/test_notebooks.py` and `python scripts/check_native.py --ptx --cpu-only`.

```sh
node docs/testing/issue-51/run-mapper.mjs dist /tmp/vector-replay
node docs/testing/issue-53/run-experiments.mjs /tmp/stride-replay
node docs/testing/issue-60/run-transfers.mjs /tmp/transfer-replay
mkdir -p /tmp/guide-replay
GUIDE_EVIDENCE=file:///tmp/guide-replay/ node docs/testing/issue-45/run-guides.mjs
node docs/testing/issue-66/inspect.mjs /tmp/rendered-66 /path/to/axe.min.js
node docs/testing/issue-66/offline.mjs /path/to/merged-main/dist dist /tmp/offline-66
```

## Limitations

No physical Android device, screen-reader speech evaluation, physical NVIDIA GPU, hardware performance measurement or learner study was available. Keyboard, touch emulation, native browser zoom, source/geometry checks and human inspection do not replace those validations. Existing videos were not re-auditioned, edited or retired; transfer caption playback and byte-preservation were explicitly verified. No simulated test results. Model recommended by the issue is Astra / High; owner instructed to use Sol to control credits; this is the Sol implementation path (exact runtime reasoning configuration is unverified). Final-head CI and independent review remain required; implementation agent does not merge.
