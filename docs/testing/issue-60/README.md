# Transfer trace and resident affine work

[Round 1 corrections and updated rendered evidence](review/README.md) cover the host creation order and the complete proposed source block. This page records the initial implementation evidence.

The trace follows the selected case’s complete starter. The source highlight moves between the Python setup, each upload, output allocation, launch, guard, assignment, download and print. The host and device buffer lists show capacity. The three counters show logical bytes requested by the copy calls. The memory panels use headings and text in reading order, without drawing physical connector routes. [Issue #60](https://github.com/snowch/cuda-python-lab/issues/60)

The old explanation started with “In main(), cuda.to_device copies x and y to the GPU.” The trace answers which arrays exist after each source line and which operation changes the copy counts. It replaces the separate collapsed starter excerpt with the complete worked source and a single step controller. The editor still accepts arbitrary programs. The starter display stays labelled when custom code is open, and predictions and run interpretation follow the current source.

## Acceptance evidence

| Gate | Evidence |
| --- | --- |
| Arithmetic and real execution | The two starters, the two original `.nbytes` edits and 12 repeated-launch variants ran in GPGPU-Sim. The independent oracle checks each array against `1 + 0.75 * i`. Exact Python, stdout, case, logical counts, source SHA-256 and compiled PTX SHA-256 are recorded. Unit tests cover changed arrays, changed stdout and unrecognized source. [Run ledger](experiments.json) · [Python programs](programs) · [Regression](../../../tests/transfer-trace.test.mjs) |
| Visible learner path | The required instructions, comparison controls, proposed source and Apply are visible. The case prediction precedes the editor. Interpretation sits directly below the actual Console output and is withdrawn for arbitrary edits, previous results and Python errors. The verification exercises two cases, a saved custom program, Apply, Undo, exact export, reload, injected failed save and Retry. [Fresh task](screens/390-fresh-task.jpg) · [Actual resident run](screens/390-resident-result.jpg) · [Actual repeated-copy run](screens/390-every-result.jpg) · [Recovery](screens/390-failed-save.jpg) |
| Rendered interaction | Chromium and Playwright exercised phone, portrait tablet and desktop at 320, 390, 820, 1024 and 1440 CSS pixels in both themes. Axe checked the complete lesson. Touch emulation, native 200% zoom, keyboard stepping, no page-wide overflow and reduced motion were exercised. [320 dark source](screens/320-dark-allocate.jpg) · [820 light full lesson](screens/820-light-page.jpg) · [200% zoom](screens/200-percent-light.jpg) · [Phone before and after](screens/comparison-390-light.jpg) · [Eight-element result](screens/390-dark-short-result.jpg) · [Full screenshot archive](screens/journey.zip) · [Measurements](rendered.json) |
| Regression and offline | The original 38 starter cases and 51 instructions replay byte for byte against the 96-record ledger. The two-tab offline migration from merged #57 kept edited sources, notes, selected case and completion. The old recording played until explicit restart, and the new release ran the repeated-copy comparison while offline. [Replay log](guides.txt) · [Offline evidence and per-asset hashes](offline.json) · [CI](https://github.com/snowch/cuda-python-lab/pull/61/checks) |
| Recording coverage | The grid-stride player and its three unshared assets were removed following the accepted parity review. Its four-stage narration is accessible at the existing resource, and the original video remains in Git history. The transfers walkthrough stays available. [Caption and stage parity](recording-parity.md) |

## What the programs counted

Both comparison programs allocate `x`, `y` and `out` once. Both make the same affine calculation on every launch. The resident policy uploads `x` and `y` once and requests one final download. The repeated-copy policy refreshes the input buffers with `copy_to_device` before each later launch and downloads after every launch. The two directions count payload with `.nbytes` at the corresponding calls.

| Elements | Launches | Resident H2D + D2H (bytes) | Copy every launch H2D + D2H (bytes) | Source reads / writes, both policies |
| ---: | ---: | ---: | ---: | ---: |
| 33 | 1 | 264 + 132 | 264 + 132 | 66 / 33 |
| 33 | 2 | 264 + 132 | 528 + 264 | 132 / 66 |
| 33 | 3 | 264 + 132 | 792 + 396 | 198 / 99 |
| 8 | 1 | 64 + 32 | 64 + 32 | 16 / 8 |
| 8 | 2 | 64 + 32 | 128 + 64 | 32 / 16 |
| 8 | 3 | 64 + 32 | 192 + 96 | 48 / 24 |

The output allocation contributes zero bytes to both copy totals. The verified final arrays match across policies. The checks establish requested array payload and source-level reads and writes. The counters do not include the browser bridge’s internal transport or how it initializes storage. Physical traffic and timing require direct measurements. Native GPU timing remains a separate optional Appendix A activity.

## Learner-flow and disclosure review

The case label names the array length. The trace defines host, device and element size before the learner reasons about copies. What and Why identify a single change and its purpose at each step. The practical task names the exact byte-count edit and the two policies to run. The comparison question precedes a self-check disclosure containing the calculation. Learners can complete both runs without opening it. The other guided tasks, original recording, restore controls, PTX, references and native measurement are optional. Save recovery stays visible when needed.

Frontend Design and Instructional Design guided the worked-source wrapping, the single sequence of step controls, the prediction before comparison, and the local explanation of actual stdout. [Frontend Design](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) · [Instructional Design](https://github.com/joelrkohlman/instructional-design/blob/main/SKILL.md)

## Reproduce

```sh
npm ci
npm run build
npm test
npm run test:runner
python tests/test_notebooks.py
python scripts/check_native.py --ptx --cpu-only
node docs/testing/issue-60/run-transfers.mjs /tmp/transfer-runs
node docs/testing/issue-60/inspect.mjs /tmp/transfer-visuals /path/to/axe.min.js /path/to/merged-57/dist
node docs/testing/issue-60/offline.mjs /path/to/merged-57/dist dist /tmp/transfer-offline
mkdir -p /tmp/transfer-replay
GUIDE_EVIDENCE=file:///tmp/transfer-replay/ node docs/testing/issue-45/run-guides.mjs
cmp /tmp/transfer-replay/guided-runs.jsonl docs/testing/issue-45/guided-runs.jsonl
```

Build the offline baseline from merged #57 at `0fe3126a994580be3a40bb035face9df106cf95b`. The screenshots and executed programs identify the tested build in [rendered.json](rendered.json). The final evidence commit changes documentation only. GPT-6.2 Sol was used under the owner’s credit-use direction. Issue #60 recommends Astra with High reasoning.

Chromium emulation and axe were used. Physical Android, screen-reader speech, native GPU performance, human listening and uncoached learner evaluation remain unverified.
