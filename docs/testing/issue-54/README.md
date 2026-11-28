# Lesson 1 · Interactive textbook review

The approved sequence is visible on one page: introduction, complete worked Python, What/Why, architecture, and an executable experiment with interpretation. The same Previous and Next buttons remain in the worked-code header while the learner reads the explanation and diagram. The 800 px reading surface follows the approved column width. Code uses the existing Python parser and a continuous dark background in both themes. The editable example is the single existing learner program. [Approved complete HTML](https://github.com/snowch/cuda-python-lab/blob/6fc604af3794d3f33765d42b54335cdd0365df84/docs/design/issue-54/lesson-1-prototype.html) · [Owner’s learning outcomes](https://github.com/snowch/cuda-python-lab/issues/54#issuecomment-7242806421)

## What changed from the prototype

- The introductory copy defines host, device, kernel and thread before using them in the walkthrough. The step titles and What/Why stay next to the relevant line group. The exact canonical generated program appears in the worked panel, including the imports, decorator, main function and entry point.
- The diagram keeps CPU cores, GPU compute and both memory areas in fixed positions within each layout. On phones, the host sits above the device so the left-to-right arrangement does not shrink the labels. The starting state has no allocated arrays or active thread. Instruction objects sit outside the memory boxes to avoid implying that the diagram specifies their physical placement. Separate labeled arrows distinguish copying array data, loading code and submitting a launch. The code panel shows the same launch line for compile, load and launch, then highlights the actual assignment when the thread executes.
- The production course retains its header, themes, local editor, genuine runner and explicit completion control. The prototype’s output-preview textarea and reset were replaced by the existing runner, program preparation and undo. The rendered page retains the prototype’s continuous column and dark code surface. A phone can show either the full source height or the explanation and diagram, so the one sticky control pair serves both regions. Long Python lines scroll within their own panels.
- The main path contains all three instructions and the comparison. The only practical keyboard or touch actions required are stepping, editing and Run. A first-time run opens the shared runner introduction once, then Back to lesson returns focus locally. Learners can skip all disclosures on a fresh starter. Returning learners can deliberately prepare the relevant starting point while keeping their draft and prediction.

## Screens and interaction

Each comparison shows the approved HTML on the left and the integrated course on the right. Each archive includes the production full page, the code and architecture at intermediate states, the exercise, a genuine run and the reopened edited program. The listed viewports use CSS pixels.

| View | Full page and reference | Intermediate and practical views |
| --- | --- | --- |
| Phone | [390 light](screens/reference-390-light.jpg) · [390 dark](screens/reference-390-dark.jpg) | [320 compile](screens/320-light-code-6.jpg) · [320 load](screens/320-light-step-7.jpg) · [390 Console](screens/390-dark-result.jpg) · [Failed save and recovery](screens/phone-save-recovery.jpg) |
| Portrait tablet | [820 light](screens/reference-820-light.jpg) · [820 dark](screens/reference-820-dark.jpg) | [820 launch](screens/820-light-step-8.jpg) · [820 edited program reopened](screens/820-dark-reopen.jpg) |
| Desktop | [1440 light](screens/reference-1440-light.jpg) · [1440 dark](screens/reference-1440-dark.jpg) | [1440 execution stage](screens/1440-dark-code-9.jpg) · [1440 Console and interpretation](screens/1440-light-result.jpg) |

[Phone originals, 320 and 390](screens/phone.zip) · [Portrait tablet originals, 768, 820 and 900](screens/tablet.zip) · [Desktop and zoom originals](screens/desktop.zip) · [Scroll measurements, actual stdout and PTX hashes](journey.json) · [Native Chromium zoom](zoom.json)

## Independent review corrections

The original 320 px capture shrank the code-loading and array labels to about 9–10 CSS pixels. The phone layout now stacks the CPU and GPU and routes the same operations between them. It uses the full available width up to 288 px. The measured labels are **14.73** px at 320 and **16** px at 390. Every measured label stayed inside the graphic and its text bounds stayed separate from neighboring labels. The positions and overall height stayed fixed while stepping. The phone archive contains unscaled screenshots at both widths, in both themes, for copy, compile, load, launch, execute and retrieve. [320 px code loading](screens/320-light-diagram-7.jpg) · [390 px dark copy-back](screens/390-dark-diagram-10.jpg) · [All 24 diagram images in the phone archive](screens/phone.zip) · [Measured text positions](journey.json)

The launch explanation now identifies the first `1` as blocks, the second as threads per block, and `out` as the device-array argument. The recap names compilation and code loading separately from submitting work. Under the Console, the expected values and formative question name the **third experiment**. The reopened transfer run can therefore show an observed host value of 5 alongside the original experiment’s expected 0. [Launch view](screens/820-light-step-8.jpg) · [Saved transfer run](screens/820-dark-reopen.jpg) · [Independent review](https://github.com/snowch/cuda-python-lab/pull/55#issuecomment-7244446156)

## Lesson outcomes and observed evidence

| Learner outcome | Visible lesson and evidence |
| --- | --- |
| Locate execution and allocations | The introduction defines host and device. The stable labeled architecture starts empty. Each created array appears in its own region. |
| Explain definitions, first-launch compilation and loading | Steps 2 and 6–7 connect the decorator and launch to the compiler and runtime. The actual browser runs supply PTX and stdout. The diagram illustrates the sequence. |
| Read a one-block, one-thread launch | Walkthrough stage 8 highlights `kernel[1, 1](out)`, explains the two launch dimensions in order, and shows one submitted thread. Step 9 shows the thread writing to element zero. |
| Trace the CPU allocation, copies, store and print | Steps 4–5 and 9–11 connect each operation to its location and purpose. Direct device allocation is introduced as an alternative to initialising from a host array. |
| Predict and verify the three values | The prediction names `out_host`, `out` and `result`. The third run verifies the two CPU values by printing both. The intermediate device value is a source-derived model. |
| Modify real CUDA Python and interpret evidence | The run sequence below uses the existing compiler and GPGPU-Sim. The optional formative question gives immediate explanatory feedback without affecting progress. |

| Executed program | Actual stdout |
| --- | --- |
| [Unchanged canonical starter](programs/starter.py) | `out = [42.0]` |
| [Store 73](programs/written.py) | `out = [73.0]` |
| [Store 73 and also print the original host array](programs/hostPrint.py) | `out = [73.0]`, then `[0.0]` |
| [Optional transfer, host starts at 5](programs/transfer.py) | `out = [73.0]`, then `[5.0]` |

Every run above is tied to saved exact source and a case ID in the evidence. Editing a program labels existing output as a previous run and clears actual-run interpretation. A malformed Python edit produced a real SyntaxError. Preparing the starter and undoing preparation restored the custom draft, and its note survived both changes. A separate browser fault injection held the save, verified exact code and answer in the export, then retried successfully and reopened the note and source. Edited notebook exports contain the exact learner program. Completion remained manually reversible in the course tests. [Execution and UX evidence](journey.json) · [Recovery record](recovery.json) · [Offline update and restart](offline.json)

## Disclosure review

| Disclosure | Why the normal path can skip it |
| --- | --- |
| Starting program or undo | Fresh learners already have the starter. Returning learners see a named preparation action before changing code and can undo it. |
| Editor tools | Line reveals, restore, import migration and source or learner-work export are secondary to the visible Editor and Run. Notebook download stays beside Run. |
| Previous prediction, backup and recovery | Relevant when older or competing work exists. Save errors and the actionable recovery control appear beside Run without opening a teaching disclosure. |
| Runner file details and PTX | Helpful for troubleshooting or learning compiler internals. Stdout, errors and the reload action are visible without them. |
| Optional starting-value variation, topic references and native investigation | These extend the exercise after the required three runs. Browser learners already have the concept, runnable code and comparison. |

## Reproduce and verify

Build this revision and merged #52 (`75c82f73bb16c9ede5382ddf2227a20d937a8a34`) in separate clean worktrees with `npm ci && npm run build`. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to the full Chromium binary if needed. The review used Chromium 156.0.8078.79 and axe-core 4.14.1.

```sh
npm test
npm run test:runner
python tests/test_notebooks.py
python scripts/check_native.py --ptx --cpu-only
node docs/testing/issue-54/journey.mjs /tmp/first-value /path/to/axe.min.js
node docs/testing/issue-54/recovery.mjs /path/to/merged-52/dist dist /tmp/first-value
node docs/testing/issue-54/zoom.mjs dist /tmp/first-value
node docs/testing/issue-51/offline-upgrade.mjs /path/to/merged-52/dist dist /tmp/first-value-offline
mkdir -p /tmp/course-replay
GUIDE_EVIDENCE=file:///tmp/course-replay/ node docs/testing/issue-45/run-guides.mjs
cmp /tmp/course-replay/guided-runs.jsonl docs/testing/issue-45/guided-runs.jsonl
```

The implementation uses the repository’s Frontend Design and Instructional Design guidance. The full-page comparison informed the reading width, code contrast and placement of the explanation. The walkthrough and each line of the exercise tie the learner action to something they can explain or observe. Automated accessibility scans accompany keyboard and emulated touch checks. Physical devices, screen-reader speech, an uncoached learner study and native NVIDIA execution were outside this review. The owner authorised GPT-6.2 Sol in chat after the issue specified Astra with Extra High reasoning. [Frontend Design](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) · [Instructional Design](https://github.com/joelrkohlman/instructional-design/blob/main/SKILL.md)

The verification build is `4fd09d592348dd0ee689a97342f057391f2549a3`. The 12 learner journeys used touch at 320 and 390 px and keyboard input at 768, 820, 900 and 1440 px. They recorded 120 forward steps with no scroll change during activation, 48 GPGPU-Sim executions, and 12 axe scans of the final walkthrough state. Browser zoom was exercised at 100%, 150% and 200%. [Recorded coordinates and evidence](journey.json) · [Zoom record](zoom.json)

The rebuilt offline release cached the same 48 media files as merged #52. The complete offline package is 60,314,315 bytes, up 15,197 from merged #52. The simulator, compiler, native investigation archive and media entries have identical hashes. Two tabs kept using the old release until the explicit restart, then both kept their drafts, answers and completion state. Lesson 1 ran the two-print program offline, and vector-add executed the sentinel test and played its retained recording with captions. [Offline record](offline.json) · [Baseline inventory](baseline-release.json) · [New inventory](release.json)

The course replay regenerated all 96 records byte for byte. The browser and unit suite has 56 passing tests, and the dedicated GPGPU-Sim regression passed. All eight notebook tests and the CPU-only PTX cross-compilation checks passed. The archived CI output below records the full run before the independent-review correction. The linked PR checks run both jobs again for the published revision. [96-record SHA-256](logs/replay-sha256.txt) · [Replay console](logs/guides.log) · [Browser and unit logs](logs/npm-test.txt) · [GPGPU-Sim regression](logs/runner.txt) · [Notebook tests](logs/notebooks.log) · [PTX checks](logs/ptx.log) · [Archived CI run](https://github.com/snowch/cuda-python-lab/actions/runs/46180149770) · [PR checks](https://github.com/snowch/cuda-python-lab/pull/55/checks)
