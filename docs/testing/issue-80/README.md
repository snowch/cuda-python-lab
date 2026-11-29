# Lesson 12 softmax verification

Issue [#80](https://github.com/snowch/cuda-python-lab/issues/80). The tested application is `366da23eb3a40aa69cbfad05327470049fe02050`. The Lesson 1 comparison and offline upgrade use merged main `f024391d731ff930c533e3df5892a823cadaef77`.

## Teaching and interaction

The earlier explanation said that “one block handles each row and stores the sum of the shifted exponentials in scratch[0].” The revised flow begins with the actual logits. The learner selects a row and column, reads how the maximum shift works and that `exp(0) = 1`, then predicts before revealing the result. The reveal shows the selected row’s maximum and denominator and five columns of scores, shifted scores, exponentials and probabilities. The wide case moves this window with the selection. The full editor and Run remain available before reveal.

- Extreme Row 0 has maximum 1000 and shifted values [0, −1, 0, −3, −2000]. Its denominator is 2 + exp(−1) + exp(−3). Columns 0 and 2 have identical probabilities. The last probability is zero in FP32.
- Extreme Row 1 has maximum −1000. Columns 2 and 3 are equal maxima. The separate unshifted formula illustrates zero divided by zero for this row and Inf divided by Inf at the positive extreme. The actual unshifted run is checked separately in the Console.
- In the 37-column case, lanes 0–4 visit two columns each. Lane 0 visits 0 and 32. Lanes 5–31 visit one column each. In the five-column case, the other 27 lanes contribute −Inf in the maximum pass and zero in the sum pass. They still write to scratch and reach every barrier for their row.

The Lesson 1 pattern keeps one Previous/Next pair and step count beneath the code, with local What/Why. The temporal trace shows the five distances 16, 8, 4, 2 and 1 for both reductions. Direct selection links a column to its lane and scratch slot. Each scratch cell shows rounded values before and after the current step. The selected slot’s detail shows more digits. At step 7, all lanes save the row maximum privately and reach the extra barrier while scratch still holds maxima. The next step writes local sums. The final division uses the shared denominator and the saved private maximum. The kernel recomputes the shifted exponentials for the outputs.

The [Frontend Design](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) review kept the course palette, used a small column window and compact lane targets, and kept both scratch states in one grid. The responsive check caught long numbers in the wide sum tree. Scratch cells keep integer values exact and round fractional values to three significant digits. The selected slot’s detail retains more digits. The [Instructional Design](https://github.com/joelrkohlman/instructional-design/blob/main/SKILL.md) review separated row math from reduction ordering, placed the prediction before the reveal, and made the scratch-reuse barrier a discrete step. The grids use labels and adjacent values without connectors.

## Rendered comparison

| Viewport | Lesson 1 | Row calculation | CUDA trace |
| --- | --- | --- | --- |
| 390 light | [Reference](screens/390-light-lesson1.jpg) | [Fresh prediction](screens/390-light-prediction.jpg) · [Normalization](screens/390-light-normalize.jpg) · [Unshifted model](screens/390-light-negative-raw.jpg) | [Write maxima](screens/390-light-lane-maxima.jpg) · [Max tree](screens/390-light-max-tree.jpg) · [Capture barrier](screens/390-light-capture-barrier.jpg) · [Overwrite](screens/390-light-overwrite.jpg) · [Sum tree](screens/390-light-sum-tree.jpg) · [Division](screens/390-light-division.jpg) · [Wide visits](screens/390-light-wide-visits.jpg) |
| 390 dark | [Reference](screens/390-dark-lesson1.jpg) | [Fresh prediction](screens/390-dark-prediction.jpg) · [Normalization](screens/390-dark-normalize.jpg) · [Unshifted model](screens/390-dark-negative-raw.jpg) | [Write maxima](screens/390-dark-lane-maxima.jpg) · [Max tree](screens/390-dark-max-tree.jpg) · [Capture barrier](screens/390-dark-capture-barrier.jpg) · [Overwrite](screens/390-dark-overwrite.jpg) · [Sum tree](screens/390-dark-sum-tree.jpg) · [Division](screens/390-dark-division.jpg) · [Wide visits](screens/390-dark-wide-visits.jpg) |
| 820 light | [Reference](screens/820-light-lesson1.jpg) | [Fresh prediction](screens/820-light-prediction.jpg) · [Normalization](screens/820-light-normalize.jpg) · [Unshifted model](screens/820-light-negative-raw.jpg) | [Write maxima](screens/820-light-lane-maxima.jpg) · [Max tree](screens/820-light-max-tree.jpg) · [Capture barrier](screens/820-light-capture-barrier.jpg) · [Overwrite](screens/820-light-overwrite.jpg) · [Sum tree](screens/820-light-sum-tree.jpg) · [Division](screens/820-light-division.jpg) · [Wide visits](screens/820-light-wide-visits.jpg) |
| 820 dark | [Reference](screens/820-dark-lesson1.jpg) | [Fresh prediction](screens/820-dark-prediction.jpg) · [Normalization](screens/820-dark-normalize.jpg) · [Unshifted model](screens/820-dark-negative-raw.jpg) | [Write maxima](screens/820-dark-lane-maxima.jpg) · [Max tree](screens/820-dark-max-tree.jpg) · [Capture barrier](screens/820-dark-capture-barrier.jpg) · [Overwrite](screens/820-dark-overwrite.jpg) · [Sum tree](screens/820-dark-sum-tree.jpg) · [Division](screens/820-dark-division.jpg) · [Wide visits](screens/820-dark-wide-visits.jpg) |

I inspected the Chromium screenshots at 390 and 820 CSS px in both themes. The [Playwright harness](inspect.mjs) checked 320, 390, 820, 1024 and 1440 CSS px in both themes. It covered keyboard, emulated touch, local focus and scrolling, reduced motion, source containment, label fit, accessible names and root overflow across every stage in both fixtures. [Measurements](rendered.json) · [Wide sum at 390, light](screens/390-light-wide-sum.jpg) · [Wide sum at 390, dark](screens/390-dark-wide-sum.jpg) · [200% zoom light](screens/200-percent-light.jpg) · [200% zoom dark](screens/200-percent-dark.jpg) · [Outline, neighboring lessons and source targeting](navigation.log)

## Execution and learner work

The four browser GPGPU-Sim runs executed the extreme starter, the row-sum edit, the unshifted finiteness experiment, and the restored 37-column starter. The stable starters matched an independent CPU oracle for all 84 output values using an absolute tolerance of 2e−7 plus a relative tolerance of 2e−6. Each row sum was within 2e−6 of one. Equal-score probabilities matched, including the negative-maximum row. The explicit sum print gave [1.0000001 1.0000001]. The unshifted run printed nine `nan` values and one zero, with finiteness flag `False`. Its stdout and PTX are archived verbatim. The evidence JSON holds stdout as a string and represents nonfinite tokens with strings. The trace uses FP32 rounding and JavaScript’s exponential. Each PTX record contains five static `bar.sync` sites. The loop sites execute at each tree distance. [Exact source, stdout, PTX and CPU probabilities](rendered.json) · [Unshifted Console](screens/390-light-unshifted-finite-console.jpg) · [Restored wide Console](screens/820-dark-wide-restored-console.jpg)

The model and browser tests independently check all row/column owners, lane contributions, both trees, the private capture stage and the output guard. Starter source and its exact row-sum print variant retain the stable trace. Unshifted and unsupported programs withdraw it while leaving the editor and Run available. A result is interpreted only for the matching case and source. The visible guided-task menu keeps the existing save, backup, prepare and Undo flows. [Model and browser tests](../../../tests/softmax.test.mjs) · [Focused rerun](focused.log) · [Full suite](npm-test.log) · [Runner](runner.log) · [Notebook and CPU-only PTX](native.log) · [96-record guide replay](guided-replay.log)

The saved prompt follows the exact open source. It asks about the starter’s printed probabilities, the row-sum edit’s two printed sums, or nonfinite probabilities in an unshifted run. The Boolean question appears for the unshifted variant with the finiteness print. Custom source receives an open question about its output. The focused test switches cases, checks both unshifted variants and the wide unshifted case, and verifies that restoring the starter and reloading preserve both saved notes. Edited notebook exports use the same source-specific question. Chromium checks matched seven rendered questions to their corresponding notebook exports. [Independent review](https://github.com/snowch/cuda-python-lab/pull/81#issuecomment-7259186164) · [Prompt checks](prediction-prompts.json) · [Raw wide prompt](screens/390-light-saved-wide-raw.jpg) · [Finite-check prompt](screens/390-light-saved-raw-finite.jpg)

The offline harness installed merged main and saved a custom 37-column draft, prediction, completion and actual output. All survived the offline restart after updating. Prepare, Restore and both Undo paths preserved the draft. The restored starter ran offline and the trace’s first reduction step worked. All 42 media assets and both new modules were cached. The same recording caption played before and after. The release grew by 21,920 bytes. [Offline harness](offline.mjs) · [Offline record](offline.json) · [Preserved draft](screens/old-draft-after-upgrade.jpg) · [Restored offline Console](screens/new-starter-offline.jpg)

## Reproduction and limits

Build the baseline and application in separate clean worktrees. Install the pinned native requirements with nbformat and IPython.

```sh
npm ci
npm test
npm run test:runner
python tests/test_notebooks.py
python scripts/check_native.py --ptx --cpu-only
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-80/inspect.mjs /tmp/softmax-rendered /path/to/axe.min.js /path/to/baseline/dist
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-80/offline.mjs /path/to/baseline/dist dist /tmp/softmax-offline
GUIDE_EVIDENCE=file:///tmp/softmax-guides/ node docs/testing/issue-45/run-guides.mjs
cmp docs/testing/issue-68/guided-runs-v2.jsonl /tmp/softmax-guides/guided-runs.jsonl
```

Touch was emulated. Physical devices, screen-reader speech, human listening, uncoached learner validation, native GPU execution and profiling remain unverified. The recommended GPT-6.2 Astra and high-effort settings were unverifiable.
