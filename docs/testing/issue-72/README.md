# Lesson 8 histogram verification

Issue [#72](https://github.com/snowch/cuda-python-lab/issues/72). The offline and Lesson 1 comparison baseline is merged main `04444d25e4474a9cdbe04ba6144a1aefc7ce0712`. The verified application commit is `3bd9d65928846a534c49f9feb1246bfce15553b6`.

## Learner journey

The original text said “Each token selects one of four counters in counts.” The map makes that relationship explorable. Select a token to highlight its bin, or select a bin to highlight every corresponding input index. Both directions expose the relationship in text. The worked CUDA line shows how the token value becomes the counter index. The expected reference assumes all increments are counted. The edited source gate still admits the exact plain increment and withdraws the fixture mapping after other edits. The hypothetical schedule stays available.

The two-thread model unpacks the original explanation that both threads can read the same value and write the same incremented value. Each thread chooses its next operation next to the pseudo-code. The model shows its local value separately from the shared counter. The highlighted source and the What/Why feedback follow each action. Disabled actions leave the state unchanged and the adjacent text explains what each thread can do. Reset to zero and try another order. The model depicts updates to one addressed counter.

The practice stays visible. It asks for both atomic cases first, repeated observations with the hot plain increment, and another atomic run after restoring the source. Predictions and observations go in the saved notes beside Run. The Console reports what the actual program printed. The result explanation remains bound to the current source and case. It also explains why matching the reference with a plain increment could occur in an program whose result depends on the order of reads and writes.

The [Frontend Design](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) review followed the established typography and palette, kept actions beside code and used stable labels and boxes to show local and shared state. The first 320 px inspection caught movement when “unset” wrapped before the first action. Reserving a separate line for every local value resolved it. The [Instructional Design](https://github.com/joelrkohlman/instructional-design/blob/main/SKILL.md) review put token ownership before shared updates and a prediction before the optional answer. The learner chooses an order, observes its state changes and then interprets the real Console. Tile highlighting and text show the connections between tokens, threads, and bins.

## Rendered checks

The Lesson 1 reference is sequential and uses its single Previous/Next pair with a step count. Histogram token selection is independent of time. The two-thread example teaches the choice between competing legal actions, so each action lives on its thread instead of behind a global stepper. Like Lesson 1, the selected source, state and explanation stay together.

| Viewport and theme | Merged Lesson 1 | Histogram |
| --- | --- | --- |
| 390 light | [Worked step](screens/390-light-lesson1.jpg) | [Prediction](screens/390-light-prediction.jpg), [lost update](screens/390-light-lost.jpg), [serialized plain](screens/390-light-serial.jpg), [atomic](screens/390-light-atomic.jpg) |
| 390 dark | [Worked step](screens/390-dark-lesson1.jpg) | [Prediction](screens/390-dark-prediction.jpg), [lost update](screens/390-dark-lost.jpg), [serialized plain](screens/390-dark-serial.jpg), [atomic](screens/390-dark-atomic.jpg) |
| 820 light | [Worked step](screens/820-light-lesson1.jpg) | [Prediction](screens/820-light-prediction.jpg), [lost update](screens/820-light-lost.jpg), [serialized plain](screens/820-light-serial.jpg), [atomic](screens/820-light-atomic.jpg) |
| 820 dark | [Worked step](screens/820-dark-lesson1.jpg) | [Prediction](screens/820-dark-prediction.jpg), [lost update](screens/820-dark-lost.jpg), [serialized plain](screens/820-dark-serial.jpg), [atomic](screens/820-dark-atomic.jpg) |

Personally inspected Chromium screenshots for both themes, narrow and wide. Compare [balanced](screens/390-light-balanced.jpg) and [hot](screens/390-light-hot.jpg) selections. The [320 px dark atomic view](screens/320-dark-atomic.jpg) shows the wrapped instruction and side-by-side thread state. [Light](screens/200-percent-light.jpg) and [dark](screens/200-percent-dark.jpg) native Chrome zoom used the browser's 200% setting.

[Rendered measurements](rendered.json) cover 320, 390, 820, 1024 and 1440 in each theme, keyboard, touch emulation, reduced motion, stable local focus/scroll/position, source containment, root overflow and axe WCAG checks. [Focused regression](../../../tests/histogram.test.mjs) ([result](focused.log)) covers all six legal ordinary orders using an independent oracle. Two orders finish at 2 and four at 1. Both atomic orders finish at 2. It checks illegal actions, local values, reset, all 64 token mappings, source selection, prepare and undo, and restore.
The visual worktree used a development release ID. Its 138 shipped assets matched the clean build byte for byte, with differences in HTML build provenance and license path headings recorded in [asset comparison](asset-equivalence.json). The offline test used the clean, commit-stamped release. The [navigation check](navigation.log) followed the course outline and neighboring lessons and used Show target line to make the plain edit.

## Simulator and native verification

| Run | Actual simulator counts | Independent scalar reference |
| --- | --- | --- |
| Balanced atomic | `[8, 8, 8, 8]` | `[8, 8, 8, 8]`, total 32 |
| Hot atomic | `[0, 0, 32, 0]` | `[0, 0, 32, 0]`, total 32 |
| Hot plain, four runs | `[0, 0, 2, 0]` each | `[0, 0, 32, 0]`, total 32 |
| Hot atomic restored | `[0, 0, 32, 0]` | `[0, 0, 32, 0]`, total 32 |

[Exact source, stdout, PTX, reference and interpretation for seven runs](rendered.json). Inspect the [atomic](screens/390-light-atomic-console.jpg), [plain](screens/390-light-plain-console.jpg) and [restored](screens/390-light-restored-console.jpg) Console screenshots. Each plain observation was an integer from 1 to 32 at bin 2, with the other bins zero. The experiment accepts any value in that range and has a distinct interpretation for a matching count. The browser PTX contained an atomic add for all three atomic runs and none for the four plain runs. Native CPU-only PTX compilation and notebook checks ran separately.

[Guide replay](guided-replay.log) reproduced all 96 records, including all 38 pristine cases and 51 authored instructions. The generated JSONL matched the existing [historical ledger](../issue-68/guided-runs-v2.jsonl) byte for byte, including the four plain observations. The historical ledger remains the reference.

## Offline upgrade

The [offline harness](offline.mjs) installs the actual merged-main release. It saves a custom hot-bin host program, case notes and completion, runs the program offline, and plays a caption from the recording. It downloads the new release and restarts while offline. The new release retains the exact draft, notes, case, completion and previous stdout. The custom map withdraws until the starter is explicitly prepared or restored. Undo of either action recovers the exact draft. The restored starter runs offline and returns `[0, 0, 32, 0]`. The model also accepts actions offline. The existing media entries remain byte-identical and cached, and the same histogram cue plays after upgrade. [Offline records](offline.json), [draft](screens/old-draft-after-upgrade.jpg), [offline Console](screens/new-starter-offline.jpg).

## Reproduction and limitations

Use the repository's pinned dependencies. Build baseline and application worktrees separately. The screenshot and upgrade harnesses take absolute paths.

```sh
npm ci
npm test
npm run test:runner
python tests/test_notebooks.py
python scripts/check_native.py --ptx --cpu-only
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-72/inspect.mjs /tmp/histogram-rendered /path/to/axe.min.js /path/to/baseline/dist
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-72/offline.mjs /path/to/baseline/dist dist /tmp/histogram-offline
GUIDE_EVIDENCE=file:///tmp/histogram-guides/ node docs/testing/issue-45/run-guides.mjs
cmp docs/testing/issue-68/guided-runs-v2.jsonl /tmp/histogram-guides/guided-runs.jsonl
```

Local results: [full suite](npm-test.log), [runner](runner.log), [notebooks and PTX](native.log), [visual checks](visual.log), [offline](offline.log).

Chromium 156 emulated touch. Physical devices, screen-reader speech, listening quality and independent learner validation remain unverified. Native NVIDIA execution and timing remain unverified. The issue recommends GPT-6.2 Astra with high effort. The session does not expose verifiable model and effort settings.
