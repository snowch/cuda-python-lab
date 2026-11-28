# Round 1 review corrections

[Independent review of 356797d](https://github.com/snowch/cuda-python-lab/pull/57#issuecomment-7246007196) · [Owner connector requirement](https://github.com/snowch/cuda-python-lab/issues/53#issuecomment-7245614904) · [Original arithmetic and recording evidence](../README.md)

The rendered and execution evidence here used application source `e860a0d4a78447a1e06c9e57ae62f57f223021e9`. The geometry regression uses the rendered SVG from that build. The grid-stride visit grid has no arrow connectors.

## 1. Follow the required comparison in place

The 35-element path keeps the launch, stride, kernel, preview and Apply visible beneath Run the experiment. The starter case label identifies its original launch. Every prediction and result uses the applied program. The Console shows the current launch and stride and interprets the same element in all four runs. Stale and failed runs retain their Console status and suppress the interpretation. The optional comparison link opens the single saved prediction.

| Run at 2 × 4 | Actual output at index 7 | Interpretation |
| --- | ---: | --- |
| Multiply by two, all launched threads | 16 | The source maps index 7 to one thread. |
| Multiply by two, threads per block | 16 | Competing stores form a data race. They can store the same value. |
| Count visits, all launched threads | 1 | The separate kernel counts one visit. All 35 entries were ones. |
| Count visits, threads per block | 2 | The separate kernel counts repeated visits. Four entries were ones and 31 were twos. |

The learner-path harness selected each combination through the visible interface, prepared it, predicted, used Run and checked the complete printed array against independent values. It reopened the saved final program in both themes, verified that current evidence stayed attached to its source, and exercised a malformed edit and an injected save failure. The browser regression also previews and applies from a saved custom program, reopens it with Undo and compares its exported bytes and prediction. [Four observed runs](rendered.json) · [Browser regression](../../../../tests/grid-stride.test.mjs) · [Fresh phone path](screens/390-fresh-comparison.jpg) · [Counter evidence at the Console](screens/390-count-block-output.jpg)

### Disclosure audit

| Remains in the visible path | Optional disclosure and why it can be skipped |
| --- | --- |
| Worked loop, trace controls, element ownership and counts | The retained recording and references provide alternative explanations. |
| Case, comparison instructions, all three controls, preview and Apply | Other guided tasks include the original additional exercises. Preparation and Undo there handle reopening or reverting code. The everyday Apply path previews its scope and exposes the safety checkpoint. |
| Prediction, complete Python, Run, Console status, output and its interpretation | Editor tools hold export, restore and line navigation. Compiled PTX and file-download details support inspection and recovery. The notebook action stays available beside Run. |
| Failed-save warning with export and Retry | Recovery copies and older predictions are available when applicable. |
| Lesson completion and navigation | Further GPU investigation is for physical-device follow-up. |

The revision follows the existing one-column, offline textbook design. The visible comparison is the primary practical activity. The original guided tasks remain accessible without adding another visible selector. The completion control and course order remain stable. [Frontend Design](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) · [Instructional Design](https://github.com/joelrkohlman/instructional-design/blob/main/SKILL.md)

## 2. Read the full local Python at narrow widths

The syntax-highlighted excerpt wraps at its existing type size and indents continuation rows. The current line highlight spans both rows. The test checks that every text fragment of the highlighted statement lies within the code panel, while keeping the original source text available for selecting and revealing it. The visual harness checks both themes at five widths, including the 320 and 390 pixel phone views and actual Chromium zoom settings at 200%. [Prior 320 pixel capture](../screens/320-light-trace.jpg) · [320 light condition](screens/320-light-condition.jpg) · [390 dark condition](screens/390-dark-condition.jpg) · [200% zoom](screens/200-percent-light.jpg) · [Full rendered journey and all experiment results](screens/journey.zip)

## 3. Separate instruction flow and the device write

In the wide diagram, loaded instructions enter the left side of GPU compute. The device write leaves on the right and leads to `out`. On phones, the vertical instruction arrow sits left of the labels. Both layouts keep the boxes and toolbar where they were. Dashed instruction flow and solid data flow remain distinct in both themes. The arrowheads fit their marker bounds. [Tablet before and after](screens/connectors-820-light.jpg) · [Stacked phone, dark theme](screens/connectors-320-dark.png) · [All 11 states in all eight views](screens/connectors.zip)

The regression measures CSS-pixel clearance for the painted connector routes and projected arrowheads, including intersections and distances to text and unrelated object cards. Component frames are intentional boundaries. Source and destination object contact is allowed only at the documented first or last segment. It tests all 11 states in eight viewport/theme combinations. The former tablet path reports approximately −1.91 CSS pixels of minimum clearance. The corrected pair is separated by at least 77 CSS pixels across the tested views. The repository rules require a similar regression and rendered screenshots for future connector diagrams. [Geometry log](geometry.txt) · [Regression and old-route fixture](../../../../tests/first-value-connectors.test.mjs) · [Design guide](../../../course-design-guide.md#connector-verification) · [Repository instructions](../../../../AGENTS.md)

## Reproduce

From a built course, with Chromium available:

```sh
node docs/testing/issue-53/inspect.mjs /tmp/grid-visuals /path/to/axe.min.js
node docs/testing/issue-53/inspect-connectors.mjs /tmp/diagram-states /path/to/previous/dist
node --test tests/grid-stride.test.mjs tests/first-value-connectors.test.mjs
node docs/testing/issue-53/offline.mjs /path/to/merged-52/dist dist /tmp/grid-offline
```

The original 96-record course replay still matches byte for byte. The replay harness opens Other guided tasks to follow the archived grid-stride instructions. The original 30 program/fixture run records also match byte for byte. The two-tab migration verifies old video playback, saved edits and notes, completion, explicit restart and actual offline CUDA execution. [Build and replay hashes](identity.json) · [Replay log](guides.txt) · [Simulator run log](runs.txt) · [Offline migration](offline.json) · [PR checks](https://github.com/snowch/cuda-python-lab/pull/57/checks)

Chromium emulation, keyboard, touch emulation and axe were used for this verification. Physical Android, screen-reader speech, native NVIDIA execution, human listening and uncoached learner testing remain unverified. The grid-stride recording stays available for the independent parity decision.
