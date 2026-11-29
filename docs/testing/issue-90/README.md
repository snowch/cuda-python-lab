# Lesson 15 precision verification

[Issue #90](https://github.com/snowch/cuda-python-lab/issues/90). Application build `02257c939e23b3b0587c38451a07fa5652fcf2cb`; upgrade baseline `e321dba7a39cacc10f3503a445664d5fafc2376c` (merged main after stencil). Subsequent commits add evidence and synchronize browser assertions with asynchronous UI transitions; they do not alter the app.

## Learning design and acceptance

The introduction explains why gaps between representable values matter, and corrects “a values”. Before revealing the model, select one of the two actual threads, inspect the three stored array values and predict which grouping preserves 1. The original full Python editor and Run remain available. The optional reveal follows Lesson 1's local Previous/Next, step count, active kernel line, What happens and Why. The number line uses proportional positions for the exact sum (diamond) and rounded result (circle), and text gives both endpoints and distances. There are no connector arrows. Exactly representable sums show neighbors as exact symbolic offsets where decimal expansions would be unwieldy.

For thread 0 of the near fixture, the first exact sum 16,777,217 is halfway between 16,777,216 and 16,777,218; the lower significand bit is 0 for the former. The second addition uses the saved rounded intermediate, giving 0. Regrouping cancels the opposite values first and gives 1. Thread 1 at 2^23 preserves 1 in either grouping; smaller integer cases preserve 1 in both too. The model-only boundary example distinguishes spacing of 1 immediately below 2^24 and 2 above. The model tests adjacent values, both tie endpoints, negative and zero cases, both additions for all eight row/grouping combinations, and absolute/relative error (undefined at zero). Exact reference is limited to these integer inputs; no conclusion that regrouping always improves sums or that native GPUs have identical compiler behavior. [Model and browser tests](../../../tests/precision.test.mjs).

Design sources: [shared course design guide](../../course-design-guide.md), [Frontend Design](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) and [Instructional Design](https://github.com/joelrkohlman/instructional-design/blob/main/SKILL.md). Keep typography and theme consistent, minimal controlled cases, concrete prediction before explanation, local step feedback and a separate actual run; don't replace the learner's edited source. No changes to kernels, fixtures, runner, authored guide sequence or recordings. [Navigation and guide entry](navigation.log).

## Actual compiled experiments

The archive records exact downloaded source, notebook prediction, raw stdout, independent reference, interpretation and complete PTX. Each actual program ran in GPGPU-Sim; all eight printed values agree with the selected grouping's per-step independent oracle. In the compiled PTX, both additions are `add.rn.f32`; the input load/address order changes from a,b,c to a,c,b for regrouping. The second add consumes the first result. These are actual compiled instructions for the tested source, not hardware timing or native compiler claims. [Raw runs](rendered.json).

| Case and grouping | Actual stdout | Matches starter arithmetic | Absolute / relative error per output |
| --- | --- | --- | --- |
| Near, starter | `[0.0, 1.0]` | Yes | 1 / 1; 0 / 0 |
| Near, regrouped | `[1.0, 1.0]` | No | 0 / 0; 0 / 0 |
| Smaller, restored starter | `[1.0, 1.0]` | Yes | 0 / 0; 0 / 0 |
| Smaller, regrouped | `[1.0, 1.0]` | Yes | 0 / 0; 0 / 0 |

The exact sum is 1 for every row, but comparison to starter arithmetic and error relative to exact sum are different questions. Variant-specific output feedback is separate from both. Unknown edited programs withdraw the trace and use general prediction wording; matching source recovers it. Previous stdout is not reinterpreted as current output. Prepare/Undo, Restore/Undo, case-specific notes, shared kernel edits and Python/notebook export are exercised.

## Rendered comparison

| Viewport | Lesson 1 | Precision |
| --- | --- | --- |
| 390 light | [Reference](screens/390-light-lesson1.jpg) | [Prediction](screens/390-light-fresh.jpg) · [Midpoint](screens/390-light-midpoint.jpg) · [Second](screens/390-light-second.jpg) · [Regroup 1](screens/390-light-regroup-first.jpg) · [Regroup 2](screens/390-light-regroup-second.jpg) · [Small](screens/390-light-small.jpg) |
| 390 dark | [Reference](screens/390-dark-lesson1.jpg) | [Prediction](screens/390-dark-fresh.jpg) · [Midpoint](screens/390-dark-midpoint.jpg) · [Second](screens/390-dark-second.jpg) · [Regroup 1](screens/390-dark-regroup-first.jpg) · [Regroup 2](screens/390-dark-regroup-second.jpg) · [Small](screens/390-dark-small.jpg) |
| 820 light | [Reference](screens/820-light-lesson1.jpg) | [Prediction](screens/820-light-fresh.jpg) · [Midpoint](screens/820-light-midpoint.jpg) · [Second](screens/820-light-second.jpg) · [Regroup 1](screens/820-light-regroup-first.jpg) · [Regroup 2](screens/820-light-regroup-second.jpg) · [Small](screens/820-light-small.jpg) |
| 820 dark | [Reference](screens/820-dark-lesson1.jpg) | [Prediction](screens/820-dark-fresh.jpg) · [Midpoint](screens/820-dark-midpoint.jpg) · [Second](screens/820-dark-second.jpg) · [Regroup 1](screens/820-dark-regroup-first.jpg) · [Regroup 2](screens/820-dark-regroup-second.jpg) · [Small](screens/820-dark-small.jpg) |

| Viewport | Near starter | Near regrouped | Small starter | Small regrouped |
| --- | --- | --- | --- | --- |
| 390 light | [Console](screens/390-light-near-console.jpg) | [Console](screens/390-light-near-regroup-console.jpg) | [Console](screens/390-light-small-console.jpg) | [Console](screens/390-light-small-regroup-console.jpg) |
| 390 dark | [Console](screens/390-dark-near-console.jpg) | [Console](screens/390-dark-near-regroup-console.jpg) | [Console](screens/390-dark-small-console.jpg) | [Console](screens/390-dark-small-regroup-console.jpg) |
| 820 light | [Console](screens/820-light-near-console.jpg) | [Console](screens/820-light-near-regroup-console.jpg) | [Console](screens/820-light-small-console.jpg) | [Console](screens/820-light-small-regroup-console.jpg) |
| 820 dark | [Console](screens/820-dark-near-console.jpg) | [Console](screens/820-dark-near-regroup-console.jpg) | [Console](screens/820-dark-small-console.jpg) | [Console](screens/820-dark-small-regroup-console.jpg) |

Chromium 156 and Playwright exercised 320/390/820/1024/1440 in both themes, reduced motion, keyboard, emulated touch, axe, local focus, active code visibility, marker geometry, target sizes, root width and actual Chromium 200% zoom. [Light zoom](screens/200-percent-light.jpg) · [Dark zoom](screens/200-percent-dark.jpg). I visually inspected the rendered Lesson 1 and precision view screenshots across both themes and phone/tablet sizes. [Layout and run data](rendered.json).

## Regression and offline

The saved draft, prediction, selected case, completion and real prior stdout survive an upgrade from merged main. Both new modules are cached and all 42 media hashes match. The release adds 13,697 bytes (57,480,440 → 57,494,137 bytes in the precache manifest). Restore and Undo work; the starter runs offline and the recording shows its caption. [Offline record](offline.json) · [Saved draft](screens/old-draft-after-upgrade.jpg) · [Offline Console](screens/new-starter-offline.jpg).

The [96-record guide replay](guided-replay.log) against app commit `de3127f799bb37198930cb0e2ba06afff68a14be` was byte-identical to the accepted ledger SHA256 `4682b8e9de6fdd35bc809546c6524d7d412971612212080575403bd04626f3cc`. Only prediction copy and browser test initialization changed afterward. The [initial full suite](npm-test-initial.log) passed 100/100 on that initial application commit. The [second full suite](npm-test.log) on the final application code passed 97/100: I had copied untracked evidence scripts into the clean worktree while the suite ran (changed release identity, deployment stability assertion), and two browser tests asserted immediately before asynchronous UI updates (divergence initial select count and precision Undo prompt). The clean rechecks passed [deployment and divergence 5/5](clean-build-recheck.log) and [precision 4/4](clean-focused.log). The test-only follow-up waits for the asserted DOM state, keeping every existing assertion and test case. [Final targeted rechecks](final-rechecks.log) cover all three affected suites. The exact-head full suite remains subject to CI; no claim of a clean single-run full pass on the final head. [Focused](focused.log) · [Runner](runner.log) · [Native](native.log).

## Reproduce

Build both releases in clean worktrees; install native requirements with nbformat/IPython and use Chromium plus an axe-core browser script.

```sh
npm ci
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm test
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm run test:runner
python tests/test_notebooks.py
python scripts/check_native.py --ptx --cpu-only
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-90/inspect.mjs /tmp/precision-rendered /path/to/axe.min.js /path/to/baseline/dist
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-90/offline.mjs /path/to/baseline/dist dist /tmp/precision-offline
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-90/navigation.mjs
GUIDE_EVIDENCE=file:///tmp/precision-guides/ PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-45/run-guides.mjs
cmp docs/testing/issue-68/guided-runs-v2.jsonl /tmp/precision-guides/guided-runs.jsonl
```

Physical devices, screen-reader speech, human listening, independent learner evaluation, native GPU execution and hardware profiling remain unverified. The recommended GPT-6.2 Astra and high-effort configuration could not be verified in this session.
