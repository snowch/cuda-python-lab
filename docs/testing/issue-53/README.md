# Grid-stride visits and overlapping stores

The [round 1 review evidence](review/README.md) covers the revised required experiment path, narrow code layout and Lesson 1 connector geometry. The measurements on this page are for the initial review build.

The loop excerpt, Back/Next controls and explanation stay together above the visit grid. Selecting a thread shows its start and successive loop checks. Selecting an element shows every reaching thread and the first index that those threads share. The workbench below contains the complete editable Python, one case prediction and the simulator Console. The source link selects the line in the kernel actually being launched. [Issue #53](https://github.com/snowch/cuda-python-lab/issues/53) · [Audit lesson decisions](../../course-audit/lessons.md)

## Run the counterexample

In the 35-element case, open **Compare launches or count visits** and choose four threads per block. Apply **All launched threads** with **Multiply by two** and run it. Repeat with **Threads per block**. Then repeat both rules with **Count visits**. Changing the multiplication stride can update the shared kernel across cases, which the preview explains before applying. The separate counting kernel is stored with this case and preserves the shared multiplication kernel. Undo preparation reopens the exact displaced program.

| Launch and loop | Source-derived visits | Actual GPGPU-Sim evidence |
| --- | --- | --- |
| 35 elements, 2 × 8, grid stride 16 | Thread 3 visits 3 and 19. Each cell has one visit. | The multiplication printed 8 and 40 at those indices. The counter printed 35 ones. |
| 35 elements, 2 × 4, grid stride 8 | Thread 3 visits 3, 11, 19 and 27. Each cell has one visit. | The multiplication printed 8, 24, 40 and 56 at those indices. The counter printed 35 ones. |
| 35 elements, 2 × 4, block-width stride 4 | Thread 3 visits 3, 7, 11, 15, 19, 23, 27 and 31. Thread 7 visits 7, 11, 15, 19, 23, 27 and 31. First overlap is 7. There are 66 visits. | The multiplication printed the same 35 values as the correct run. The counter printed four ones followed by 31 twos. |
| 7 elements, 2 × 8, grid stride 16 | Seven threads enter the loop and nine skip it. Global thread 7 fails the loop check. | Multiplication printed 2 through 14 by twos. The counter printed seven ones. |

Repeated non-atomic stores form a race even when the competing threads compute equal values. The unchanged numerical array is one observation. The independently enumerated count and the atomic increment experiment show which cells receive repeated visits. The logs bind stdout and compiled PTX to the exact complete program and fixture. Both versions of the unused multiplication kernel were also tested with the counter. The results establish logical visits for the supported inputs. Timing, ordering between threads, SM placement and speedup remain outside this experiment. [Thirty actual runs](experiments.json) · [Complete Python sources](programs) · [Independent arithmetic tests](../../../tests/grid-stride.test.mjs)

## Rendered evidence

| View | Full-page and practical views |
| --- | --- |
| Phone | [320 light trace](screens/320-light-trace.jpg) · [390 dark overlap](screens/390-dark-overlap.jpg) · [Failed save and retry](screens/390-recovery.jpg) |
| Portrait tablet | [820 dark full page](screens/820-dark-page.jpg) · [1024 light editing](screens/1024-light-editor.jpg) |
| Desktop | [1440 light full page](screens/1440-light-page.jpg) · [Counter result](screens/1440-dark-result.jpg) |
| Zoom | [200% via Chromium settings](screens/200-percent-light.jpg) |

[Before and after on a phone](screens/comparison-390-light.jpg) · [Before and after on a tablet](screens/comparison-820-dark.jpg) · [All screenshots](screens/journey.zip) · [Axe, widths and zoom](rendered.json)

Frontend Design and Instructional Design guided the reading order. The complete Python appears once in the editor. The syntax-highlighted excerpt lets the learner follow the loop locally. The grid uses underlining for the current visit and an outline for the selected index. Each button names its count. The comparison disclosure contains optional controls. The default loop, bounds, counts and reverse mapping stay visible. Keyboard, emulated touch and reduced motion were exercised. [Frontend Design](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) · [Instructional Design](https://github.com/joelrkohlman/instructional-design/blob/main/SKILL.md)

## Verification

- Unsupported edits keep the editor, prediction and Run available. Browser tests cover manual edits, preview and apply, source reveal, per-case notes and undo of both the shared kernel and a case-only counter. An injected save failure blocked Apply. Export kept the source and note. Retry restored durable saves. The stale-result and malformed-source checks included a real Python error. [Browser tests](../../../tests/grid-stride.test.mjs) · [Rendered recovery reproduction](inspect.mjs)
- The original 96-record guided replay regenerated byte for byte. It covers all 38 pristine cases and 51 instructions. The original source and stdout checks were preserved. The predictor assertion for grid-stride now checks its applied launch and stride. [Replay hash](replay-sha256.txt) · [Notebook checks](logs/notebooks.txt) · [CPU-only PTX checks](logs/ptx.txt) · [Reproduction](../issue-45/run-guides.mjs) · [PR checks](https://github.com/snowch/cuda-python-lab/pull/57/checks)
- From merged #52, two open tabs retained the old release before explicit restart. The replacement kept both byte-exact programs, the selected case, notes and completion. Both lessons ran offline, including the separate atomic counter. The 45 remaining media assets match the old release by hash. A clean install made zero requests for the three retired vector-add assets. Removing them saves 1,454,994 gross bytes. The complete offline release is 58,880,888 bytes, a net saving of 1,418,230 from merged #52. [Offline upgrade](offline.json) · [Before inventory](baseline-release.json) · [After inventory](release.json) · [Recording parity](recording-parity.md)
- The branch includes the partner agent’s approved merge of the Lesson 1 toolbar. I replayed the placement and zoom check on the integrated branch. [PR #56 harness](../pr-56/verify.mjs) · [Partner acceptance](https://github.com/snowch/cuda-python-lab/pull/56#issuecomment-7245373211)

The rendered and execution evidence identifies build af6fba24aeff369097b590927fa37470bb944fc2. Build with npm ci and npm run build. Use a full Chromium executable for these checks. For the offline harness, build merged #52 at commit 75c82f73bb16c9ede5382ddf2227a20d937a8a34 in a separate worktree.

```sh
npm test
npm run test:runner
python tests/test_notebooks.py
python scripts/check_native.py --ptx --cpu-only
node docs/testing/issue-53/run-experiments.mjs /tmp/grid-runs
node docs/testing/issue-53/inspect.mjs /tmp/grid-visuals /path/to/axe.min.js
node docs/testing/issue-53/offline.mjs /path/to/merged-52/dist dist /tmp/grid-offline
mkdir -p /tmp/course-grid-replay
GUIDE_EVIDENCE=file:///tmp/course-grid-replay/ node docs/testing/issue-45/run-guides.mjs
cmp /tmp/course-grid-replay/guided-runs.jsonl docs/testing/issue-45/guided-runs.jsonl
```

This session used GPT-6.2 Sol under the owner’s instruction to keep credit usage down. Issue #53 specified Astra with High reasoning. Browser verification used Chromium and axe. Physical Android, screen-reader speech, native NVIDIA execution, human listening and uncoached learner testing remain unverified.
