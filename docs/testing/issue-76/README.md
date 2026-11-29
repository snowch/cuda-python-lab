# Lesson 10 tiled transpose verification

Issue [#76](https://github.com/snowch/cuda-python-lab/issues/76). Lesson 1 comparisons and offline upgrade start from merged main `c9cbe49f63a76d94085b610aace3f9ee886fa0b6`. The application tested here is `a558b9fff7fab622b2ab8e30035fbcd1dc0f89b6`.

The revised lesson addresses both [independent review findings](https://github.com/snowch/cuda-python-lab/pull/77#issuecomment-7256315156). The bank comparison names the shared write during tile loading and the transposed shared read before the global store. Each prediction now has its own optional reveal. The worked code, answer, and interactive tile or bank grids appear together. Both disclosures can open with Enter or Space with no prediction submitted. The full editor and Run remain available from the fresh view.

## What the learner can see

The earlier Lesson 10 explanation said that threads “read it with the coordinates swapped.” The input, shared and output tiles now show the affected cells together. The learner predicts who loaded the selected output, then steps through load, barrier, and read/write. For output [0, 2], loader (0, 2) stages 17 and writer (2, 0) reads it. At the rectangular edge, Block (1, 1) has 15 loads and 15 stores. All 64 threads reach the barrier. The selected value 143 moves from input [10, 12] through shared [2, 4] to output [12, 10]. Skipped loads leave an unset shared slot. Unused padding has its own label.

The bank lesson opens with a second prediction about padding. After reveal, its switches select a warp, a shared instruction, and the displayed pitch. Both pitch cards summarize the same warp and instruction. Selecting a lane highlights its bank. Selecting a bank highlights all the lanes requesting its words. Active and guarded lanes are individually labeled. The address model and the Console each describe their own evidence.

| Warp 0, full 8-wide tile | Pitch 8 banks / maximum distinct words per bank | Pitch 9 banks / maximum distinct words per bank |
| --- | --- | --- |
| Shared write (tile load) | 32 / 1 | 29 / 2 |
| Transposed shared read | 16 / 2 | 29 / 2 |

For the separate 32-wide illustration, pitch 32 gives one used bank with 32 distinct words. Pitch 33 gives 32 banks with one word each. The model assumes aligned four-byte FP32 words and 32 banks. The pure regression also checks a shared word requested by two lanes and a distinct word assigned to the same bank. Word offsets and distinct word counts are analytical. The simulator runs below supply numerical correctness evidence.

The [Frontend Design](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) review kept the lesson palette and readable labels, with three tiles side by side at tablet width and stacked on phones. Axe caught a mismatch between visible and accessible pitch labels. A space between their title and metric made the names match. The [Instructional Design](https://github.com/joelrkohlman/instructional-design/blob/main/SKILL.md) review kept ownership before bank arithmetic, made both predictions optional, and put the saved executable prediction next to Run.

## Rendered review

The worked view follows Lesson 1 with one Previous/Next pair, a count below the source, and local What/Why. The longer code uses a local viewport. Selecting a tile cell or a bank uses the object itself. The model updates the rest of the selection without a separate navigation menu.

| Viewport | Lesson 1 | Tiled transpose |
| --- | --- | --- |
| 390 light | [Reference](screens/390-light-lesson1.jpg) | Before reveal [tile](screens/390-light-prediction.jpg) · [warp](screens/390-light-bank-prediction.jpg). After reveal [load](screens/390-light-load.jpg) · [barrier](screens/390-light-barrier.jpg) · [write](screens/390-light-write.jpg) · [output](screens/390-light-square-output.jpg) · [edge](screens/390-light-edge-output.jpg) · [shared read](screens/390-light-actual-pitches.jpg) · [shared write](screens/390-light-write-pitches.jpg) · [32-wide](screens/390-light-wide-32.jpg). |
| 390 dark | [Reference](screens/390-dark-lesson1.jpg) | Before reveal [tile](screens/390-dark-prediction.jpg) · [warp](screens/390-dark-bank-prediction.jpg). After reveal [load](screens/390-dark-load.jpg) · [barrier](screens/390-dark-barrier.jpg) · [write](screens/390-dark-write.jpg) · [output](screens/390-dark-square-output.jpg) · [edge](screens/390-dark-edge-output.jpg) · [shared read](screens/390-dark-actual-pitches.jpg) · [shared write](screens/390-dark-write-pitches.jpg) · [32-wide](screens/390-dark-wide-33.jpg). |
| 820 light | [Reference](screens/820-light-lesson1.jpg) | Before reveal [tile](screens/820-light-prediction.jpg) · [warp](screens/820-light-bank-prediction.jpg). After reveal [load](screens/820-light-load.jpg) · [barrier](screens/820-light-barrier.jpg) · [write](screens/820-light-write.jpg) · [output](screens/820-light-square-output.jpg) · [edge](screens/820-light-edge-output.jpg) · [shared read](screens/820-light-actual-pitches.jpg) · [shared write](screens/820-light-write-pitches.jpg) · [32-wide](screens/820-light-wide-32.jpg). |
| 820 dark | [Reference](screens/820-dark-lesson1.jpg) | Before reveal [tile](screens/820-dark-prediction.jpg) · [warp](screens/820-dark-bank-prediction.jpg). After reveal [load](screens/820-dark-load.jpg) · [barrier](screens/820-dark-barrier.jpg) · [write](screens/820-dark-write.jpg) · [output](screens/820-dark-square-output.jpg) · [edge](screens/820-dark-edge-output.jpg) · [shared read](screens/820-dark-actual-pitches.jpg) · [shared write](screens/820-dark-write-pitches.jpg) · [32-wide](screens/820-dark-wide-33.jpg). |

I inspected the Chromium screenshots in both themes, including the fresh predictions and revealed answers at 390 and 820 CSS px. The native disclosure control uses the course accent and stays next to its question. There is a single action to reveal each answer and begin direct exploration. The [Playwright harness](inspect.mjs) checks 320, 390, 820, 1024 and 1440 CSS px in both themes. It checks fresh and revealed accessibility, keyboard and emulated touch, local focus and scroll, source containment, label fit, reduced motion and root overflow. [Recorded measurements](rendered.json) · [200% zoom light](screens/200-percent-light.jpg) · [200% zoom dark](screens/200-percent-dark.jpg)
The [navigation and editor check](navigation.log) visited the neighboring lessons and outline, confirmed that folding and reopening each disclosure retains the direct selection, and edited the exact padding constant from Show target line.

## Actual execution and regression

The [simulation records](rendered.json) include full Python, stdout, PTX and CPU references for the square starter, both square print variants, and the padded and unpadded edge case. The padded and unpadded square print variants each produce 17. The 13 × 11 result in each rectangular run matches all 143 CPU values and ends in 143. The emitted PTX contains `bar.sync`. [Square Console](screens/390-light-square-printed-console.jpg) · [Edge Console](screens/820-dark-edge-padded-console.jpg)

The [ownership and bank regression](../../../tests/tiled-transpose.test.mjs) independently inverts coordinates and groups offsets for all 64 threads in each block, both warps, both instructions and both pitches. It checks no valid writer reads an unset slot, each valid output is written once, and padding is skipped. Browser checks cover phase movement, direct selection, source gates, prepare/undo, restore and stale results. [Full suite](npm-test.log) · [Runner](runner.log) · [Notebook/export and CPU-only PTX](native.log) · [96-record guide replay](guided-replay.log)

## Offline upgrade

The [upgrade harness](offline.mjs) installs merged main and runs a saved rectangular draft offline. After updating and explicitly restarting offline, the selected case, custom source, prediction, completion and exact stdout are restored. Prepare and Restore expose the starter, and both Undo paths recover the exact learner draft. The restored starter matches the full CPU matrix offline. The ownership reveal and barrier step work offline. The cache contains the two tile modules and all 42 media entries. The release grew by 24,739 bytes. The same caption plays before and after upgrade. [Manifest and records](offline.json) · [Preserved draft](screens/old-draft-after-upgrade.jpg) · [Restored offline Console](screens/new-starter-offline.jpg)

## Reproduction and limits

Build the baseline and application in separate clean worktrees. Install the pinned native requirements with nbformat and IPython.

```sh
npm ci
npm test
npm run test:runner
python tests/test_notebooks.py
python scripts/check_native.py --ptx --cpu-only
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-76/inspect.mjs /tmp/tile-rendered /path/to/axe.min.js /path/to/baseline/dist
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-76/offline.mjs /path/to/baseline/dist dist /tmp/tile-offline
GUIDE_EVIDENCE=file:///tmp/tile-guides/ node docs/testing/issue-45/run-guides.mjs
cmp docs/testing/issue-68/guided-runs-v2.jsonl /tmp/tile-guides/guided-runs.jsonl
```

Touch was emulated. Physical devices, screen-reader speech, human listening, independent learner validation, native GPU execution and hardware profiling remain unverified. The session did not expose verifiable model and effort settings for the recommended GPT-6.2 Astra and high-effort configuration.
