# Lesson 13 gather verification

The application for issue #82 was tested at `447c61dbdc6fe9ad616affd5d494abe8ed7f9daf`. The Lesson 1 comparison and offline upgrade start from merged main `aa1d657e202a9fe816f319b128f9535165fbcb32`. [Issue #82](https://github.com/snowch/cuda-python-lab/issues/82)

## Teaching and interaction

The earlier lesson said that “Thread i reads indices[i], uses it to select a value from values, and writes the answer to out[i].” The new trace makes all three addresses visible. The fresh view identifies the selected case, shows the actual index entries and defines the aligned, four-byte address model before the prediction. The reveal places the active assignment above the lane, index, value and output grids. The local path follows the selected object and names the offsets relative to each array. Selecting a value highlights every reader and its output. An underline marks each requested value across the whole grid, so the two starter cases show their different sector patterns in the same spatial layout. The complete Python editor and Run stay available.

The trace uses the course’s typography and theme tokens. Each sector holds eight cells. On narrow phones each group wraps to two rows and keeps touch targets at least 44 CSS px in both dimensions. An outline shows the selected chain and underlines mark all fetched values. The index rule and prediction come before the reveal. The output check uses the actual program, and repeated indices have a separate illustrative exercise. I inspected the previous, current and next lesson and the course outline in Chromium. [Frontend Design](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) · [Instructional Design](https://github.com/joelrkohlman/instructional-design/blob/main/SKILL.md) · [Rendered navigation and guide targeting](navigation.log)

Lesson 1 shows a sequence of changes to one value. This gather has a fixed sequence within each lane, and the learner compares relationships between lanes and arrays. Direct selection replaces a temporal step control. The highlighted assignment, local What/Why and sticky text path use the Lesson 1 pattern. Matching highlights connect the grids. The check walked every lane and value state without resizing the local path. Emulated taps and arrow keys preserved local focus. The eight launched lanes are shown. The analytical tests exercise a wider block and verify that guarded lanes carry no addresses.

## Rendered comparison

| Viewport | Lesson 1 | Gather |
| --- | --- | --- |
| 390 light | [Reference](screens/390-light-lesson1.jpg) | [Fresh](screens/390-light-prediction.jpg) · [Consecutive](screens/390-light-consecutive.jpg) · [Spaced sectors](screens/390-light-spaced.jpg) · [Selected path](screens/390-light-dependency.jpg) · [Direct](screens/390-light-direct.jpg) · [Repeated](screens/390-light-repeat.jpg) · [Console](screens/390-light-direct-console.jpg) |
| 390 dark | [Reference](screens/390-dark-lesson1.jpg) | [Fresh](screens/390-dark-prediction.jpg) · [Consecutive](screens/390-dark-consecutive.jpg) · [Spaced sectors](screens/390-dark-spaced.jpg) · [Selected path](screens/390-dark-dependency.jpg) · [Direct](screens/390-dark-direct.jpg) · [Repeated](screens/390-dark-repeat.jpg) · [Console](screens/390-dark-direct-console.jpg) |
| 820 light | [Reference](screens/820-light-lesson1.jpg) | [Fresh](screens/820-light-prediction.jpg) · [Consecutive](screens/820-light-consecutive.jpg) · [Spaced sectors](screens/820-light-spaced.jpg) · [Selected path](screens/820-light-dependency.jpg) · [Direct](screens/820-light-direct.jpg) · [Repeated](screens/820-light-repeat.jpg) · [Console](screens/820-light-direct-console.jpg) |
| 820 dark | [Reference](screens/820-dark-lesson1.jpg) | [Fresh](screens/820-dark-prediction.jpg) · [Consecutive](screens/820-dark-consecutive.jpg) · [Spaced sectors](screens/820-dark-spaced.jpg) · [Selected path](screens/820-dark-dependency.jpg) · [Direct](screens/820-dark-direct.jpg) · [Repeated](screens/820-dark-repeat.jpg) · [Console](screens/820-dark-direct-console.jpg) |

I inspected fresh and revealed screenshots at 390 and 820 CSS px in both themes. Playwright checked 320, 390, 820, 1024 and 1440 CSS px in both themes, including reduced motion, label and source fit, root overflow and local focus and scroll. An axe scan covered the revealed gather section. Native browser zoom at 200% returned device pixel ratio 2 and a 720 CSS px viewport in both themes. [Rendered checks](rendered.json) · [200% light](screens/200-percent-light.jpg) · [200% dark](screens/200-percent-dark.jpg)

## Execution and learner work

| Program | Value positions | `out[1]` | Modeled sectors for index reads | Modeled sectors for value reads | Static 32-bit PTX data loads |
| --- | --- | --- | --- | --- | --- |
| Consecutive starter | 0–7 | 101 | 1 | 1 | 2 |
| Spaced starter | 0, 8, …, 56 | 108 | 1 | 8 | 2 |
| Spaced direct edit | 0–7 | 101 | 0 | 1 | 1 |

All three real browser GPGPU-Sim runs matched the independent scalar oracle at all 24 output positions. The exact exported Python, stdout and PTX are archived. The direct expression changes which inputs the program reads on the spaced fixture. The repeated example demonstrates that lanes 1, 3, 5 and 7 read the same value entry at offset 36 and write to distinct output positions. The two repeated addresses occupy two modeled sectors. These source-level sector sets and PTX data instructions describe addresses and operations. Hardware traffic, timing and caching require separate measurements. [Execution evidence](rendered.json) · [Consecutive Console](screens/390-light-consecutive-console.jpg) · [Spaced Console](screens/390-light-spaced-console.jpg) · [Direct Console](screens/390-light-direct-console.jpg)

Both starters and the exact direct edit use output-specific predictions in the editor and exported notebook. Unsupported source displays a general output question and withdraws the program trace. Restore and Undo restore the matching view while retaining separate case predictions. Stale Console results stay labeled as earlier runs. The pure model rejects out-of-range, negative and nonintegral dereferences. The verification ran valid GPU programs. [Model and browser regression](../../../tests/gather.test.mjs) · [Focused suite](focused.log) · [Runner](runner.log) · [Notebook and CPU-only compilation](native.log)

The full suite ran at `b5631d56c0ca3c9d0e09dab455c477efb715288a`, which adds assertions that both gather cases display the exact kernel in the worked view. It retains the complete notebook export checks. All 149 non-HTML payload hashes match the application used for the rendered, simulator and offline evidence. The guide replay reproduced all 96 archived records byte for byte. [Full suite](npm-test.log) · [Targeted browser export test](browser-export.log) · [Guide replay](guided-replay.log)

The offline harness installed merged main, saved a spaced-case draft, prediction, completion and real stdout, and then upgraded and restarted offline. The same draft, note, case, completion and prior output remained open. Prepare, Restore and both Undo paths preserved the draft. The restored starter ran offline and the new grids worked from the cache. All 42 media files retained their hashes and both new gather modules were cached. The release grew by 14,323 bytes. The recording played the same caption before and after the upgrade. [Offline record](offline.json) · [Preserved draft](screens/old-draft-after-upgrade.jpg) · [Offline starter Console](screens/new-starter-offline.jpg)

## Reproduce

Build the baseline and application in separate clean worktrees. Use Chromium with Playwright and install the pinned native requirements with nbformat and IPython.

```sh
npm ci
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm test
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm run test:runner
python tests/test_notebooks.py
python scripts/check_native.py --ptx --cpu-only
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-82/inspect.mjs /tmp/gather-rendered /path/to/axe.min.js /path/to/baseline/dist
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-82/offline.mjs /path/to/baseline/dist dist /tmp/gather-offline
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-82/navigation.mjs
GUIDE_EVIDENCE=file:///tmp/gather-guides/ PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-45/run-guides.mjs
cmp docs/testing/issue-68/guided-runs-v2.jsonl /tmp/gather-guides/guided-runs.jsonl
```

Touch was emulated. Physical devices, screen-reader speech, human listening, independent learner validation, native GPU execution and hardware profiling remain unverified. The recommended GPT-6.2 Astra and high-effort settings were unverifiable.
