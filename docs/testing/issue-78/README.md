# Lesson 11 matrix multiplication verification

Issue [#78](https://github.com/snowch/cuda-python-lab/issues/78). The tested application is `470ff1cf59f1ed896f248436e02e52fe597cd19d`. Lesson 1 comparisons and the offline upgrade use merged main `1666a677b1ee13d3674daaed0bb9389560bfdaaa`.

## Teaching and interaction

The earlier lesson moved from “Multiply entries at the same position and sum the products” directly to the input guards. The revised lesson first asks the learner to select an output coordinate. The highlighted A row and B column supply the operands. An accessible text equivalent lists them in inner-index order. The optional reveal shows every product and running sum before introducing the CUDA stages. It opens without a submitted answer. The complete editor, saved output prediction and Run remain in the lesson flow.

In the rectangular starter, the products at out[0, 0] are −1, −1.5, 0, 1, 4 and 1.5. The first four sum to −1.5, and the final dot product is 4. At out[4, 6], the products are 1, 4, 1.5, 6, −5 and −1. The first pass accumulates 12.5, and the second finishes at 6.5. The second pass has two padded positions after inner index 5. A legitimate input zero stays labeled 0. An out-of-range shared slot is labeled 0 pad.

The trace follows the selected output at the local thread in its 4 × 4 block. Each pass shows the input writes, first barrier, four private accumulator updates and second barrier. The source viewport keeps each active statement visible. Selecting a shared A slot highlights the writing thread and all four consumers in its local row. Selecting a shared B slot highlights the writer and all four consumers in its local column. In edge Block (1, 1), valid B[4, 6] serves three threads outside the output and one valid output thread. All 16 threads reach both barriers. The final store guard skips out[5, 6] for Thread (2, 1).

The [Frontend Design](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) review kept the existing course palette and direct selection, with stable thread and shared grids. The narrow check caught inherited non-wrapping table cells. The local styles now allow labels to wrap, and the worked explanations reserve the same space across stages. The [Instructional Design](https://github.com/joelrkohlman/instructional-design/blob/main/SKILL.md) review put one complete dot product before the GPU stages, made comparison optional, and tied the saved prediction to a printed result.

## Source-level reuse

Each row is a selected block and pass, counted from the actual guarded source. Output stores happen after all passes.

| Block and pass | Naive global input reads | Tiled global input reads | Tiled shared reads | Tiled zero fills | Useful products | Padded inner products for valid outputs | Products outside the output | Final output stores |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Square Block (0, 0), pass 1 | 128 | 32 | 128 | 0 | 64 | 0 | 0 | 16 |
| Rectangular Block (1, 1), pass 1 | 24 | 16 | 128 | 16 | 12 | 0 | 52 | 3 |
| Rectangular Block (1, 1), pass 2 | 12 | 8 | 128 | 24 | 6 | 6 | 52 | 3 |

The naive comparison reads two global operands per useful product. Both algorithms have the same output stores and useful products. The tiled kernel also reads the staged operands and runs four product slots per thread per pass. The counts are source-level element operations. Memory transactions, cache effects and elapsed time require separate measurements.

## Rendered comparison

The worked example uses the Lesson 1 sequence of code, a single local Previous/Next pair and step count, and local What/Why. Related cells are emphasized directly in aligned grids, with a text explanation for owners and consumers.

| Viewport | Lesson 1 | Prediction and dot product | CUDA phases, edge and reuse | Output and counts |
| --- | --- | --- | --- | --- |
| 390 light | [Reference](screens/390-light-lesson1.jpg) | [Fresh question](screens/390-light-prediction-question.jpg) · [Reveal control](screens/390-light-prediction.jpg) · [Dot product](screens/390-light-dot.jpg) | [Load](screens/390-light-stage.jpg) · [Barrier 1](screens/390-light-first-barrier.jpg) · [Pass 1](screens/390-light-pass1.jpg) · [Barrier 2](screens/390-light-second-barrier.jpg) · [Padding](screens/390-light-edge-padding.jpg) · [Reuse](screens/390-light-reuse.jpg) · [Pass 2](screens/390-light-pass2.jpg) | [Skipped store](screens/390-light-skipped-store.jpg) · [Counts](screens/390-light-counts.jpg) · [Console](screens/390-light-rectangular-46-console.jpg) |
| 390 dark | [Reference](screens/390-dark-lesson1.jpg) | [Fresh question](screens/390-dark-prediction-question.jpg) · [Reveal control](screens/390-dark-prediction.jpg) · [Dot product](screens/390-dark-dot.jpg) | [Load](screens/390-dark-stage.jpg) · [Barrier 1](screens/390-dark-first-barrier.jpg) · [Pass 1](screens/390-dark-pass1.jpg) · [Barrier 2](screens/390-dark-second-barrier.jpg) · [Padding](screens/390-dark-edge-padding.jpg) · [Reuse](screens/390-dark-reuse.jpg) · [Pass 2](screens/390-dark-pass2.jpg) | [Skipped store](screens/390-dark-skipped-store.jpg) · [Counts](screens/390-dark-counts.jpg) · [Console](screens/390-dark-rectangular-46-console.jpg) |
| 820 light | [Reference](screens/820-light-lesson1.jpg) | [Fresh](screens/820-light-prediction.jpg) · [Dot product](screens/820-light-dot.jpg) | [Load](screens/820-light-stage.jpg) · [Barrier 1](screens/820-light-first-barrier.jpg) · [Pass 1](screens/820-light-pass1.jpg) · [Barrier 2](screens/820-light-second-barrier.jpg) · [Padding](screens/820-light-edge-padding.jpg) · [Reuse](screens/820-light-reuse.jpg) · [Pass 2](screens/820-light-pass2.jpg) | [Skipped store](screens/820-light-skipped-store.jpg) · [Counts](screens/820-light-counts.jpg) · [Console](screens/820-light-square-starter-console.jpg) |
| 820 dark | [Reference](screens/820-dark-lesson1.jpg) | [Fresh](screens/820-dark-prediction.jpg) · [Dot product](screens/820-dark-dot.jpg) | [Load](screens/820-dark-stage.jpg) · [Barrier 1](screens/820-dark-first-barrier.jpg) · [Pass 1](screens/820-dark-pass1.jpg) · [Barrier 2](screens/820-dark-second-barrier.jpg) · [Padding](screens/820-dark-edge-padding.jpg) · [Reuse](screens/820-dark-reuse.jpg) · [Pass 2](screens/820-dark-pass2.jpg) | [Skipped store](screens/820-dark-skipped-store.jpg) · [Counts](screens/820-dark-counts.jpg) · [Console](screens/820-dark-square-starter-console.jpg) |

I inspected the Chromium captures for both themes at 390 and 820 CSS px. The [render harness](inspect.mjs) checked 320, 390, 820, 1024 and 1440 CSS px in both themes, including the fresh prompt, direct emulated touch, keyboard, reduced motion, local focus and scroll, source containment, label fit, accessible names and root overflow. A separate geometry check exercised the fresh rectangular case and all nine edge stages at every width and theme. The rendered grids have no connectors. [Visual log](visual.log) [Recorded measurements](rendered.json) · [200% zoom light](screens/200-percent-light.jpg) · [200% zoom dark](screens/200-percent-dark.jpg) · [Outline, neighboring lessons and source targeting](navigation.log)

## Execution and recovery

The five archived GPGPU-Sim executions cover both starters, rectangular prints at [0, 0] and [4, 6], and a square print at [0, 0]. Every printed array matched the independent CPU oracle for all 51 distinct output elements across both fixtures. The extra lines printed 4, 6.5 and −2. The exact programs allocate the output as float32. The PTX includes FP32 instructions and both `bar.sync` instructions. [Exact source, Console, PTX and CPU arrays](rendered.json)

The [model and browser tests](../../../tests/matmul.test.mjs) cover every block, slot writer, consumer, input guard, accumulator update and output coordinate, along with the exact source gate, direct selection and learner-work recovery. A starter or its exact one-line valid coordinate print has a trace. Other edits leave the full editor and execution available and show the Restore path. Prior stdout stays visible as a previous run, without the current CPU match interpretation. [Full suite](npm-test.log) · [Runner](runner.log) · [Notebook and CPU-only PTX](native.log) · [96-record guide replay](guided-replay.log)

The [offline harness](offline.mjs) saved a square-case custom draft and its completed run before upgrading from merged main. Case, exact source, prediction, completion and prior stdout survived the update. Preparing and restoring the starter preserved both Undo paths. The restored starter executed offline and matched the CPU product. The same recording caption played before and after the update. All 42 media assets and both new modules were present in the cache. The release grew by 23,481 bytes. [Offline record](offline.json) · [Preserved draft](screens/old-draft-after-upgrade.jpg) · [Offline Console](screens/new-starter-offline.jpg)

## Reproduction and limits

Build the baseline and application in separate clean worktrees. Install the pinned native requirements with nbformat and IPython.

```sh
npm ci
npm test
npm run test:runner
python tests/test_notebooks.py
python scripts/check_native.py --ptx --cpu-only
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-78/inspect.mjs /tmp/matmul-rendered /path/to/axe.min.js /path/to/baseline/dist
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-78/offline.mjs /path/to/baseline/dist dist /tmp/matmul-offline
GUIDE_EVIDENCE=file:///tmp/matmul-guides/ node docs/testing/issue-45/run-guides.mjs
cmp docs/testing/issue-68/guided-runs-v2.jsonl /tmp/matmul-guides/guided-runs.jsonl
```

Touch was emulated. Physical devices, screen-reader speech, human listening, uncoached learner validation, native GPU execution and profiling remain unverified. The recommended GPT-6.2 Astra and high-effort settings were unverifiable in this session.
