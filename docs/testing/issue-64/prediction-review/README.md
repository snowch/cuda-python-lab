# Review corrections — model and actual output predictions

Reviewed head `dd5c8622b6ae5dba97fb6181ab679af57a9bb054`; tested source `facb1ba660a3da7130de3a1d852d00abd47d2862`. This is a bounded response to [the two independent review findings](https://github.com/snowch/cuda-python-lab/pull/65#issuecomment-7249126409), not a new lesson or a layout redesign.

## Finding 1 — evidence-matched prediction

**Analytical model:** before revealing wide writes, compare the predicted sector grouping against the calculated read and write groups. For the narrow case, predict the count from offsets 60–64 before selecting block (1,1), then check the model's read count. The existing address quiz and its explanation remain local. Neither the model nor the Console claims physical sector counters.

**Actual program:** the prediction above the editor concerns something the printed matrix can answer. The editor, case notes and real CUDA program are unchanged. Choosing a different model case does not change the actual-program prediction.

| Program | Actual output question and observed result |
|---|---|
| Wide 8×32 starter | Input [1,7] appears at out[7,1] = 40. [Prediction](wide-starter-prediction.jpg), [Console](wide-starter-console.jpg) |
| Narrow 5×13 starter | Input [4,12] appears at out[12,4] = 65. [Prediction](narrow-starter-prediction.jpg), [Console](narrow-starter-console.jpg) |
| Wide and narrow known slice edit | Additionally predict the eight printed slice values. Both print 1 through 8; [wide](wide-slice-console.jpg), [narrow](narrow-slice-console.jpg). |
| Custom program (both shapes) | Ask what the current source prints, without claiming that the fixed starter model applies. Prior output stays explicitly stale and the starter interpretation is withdrawn. [Wide](wide-custom-prediction.jpg), [narrow](narrow-custom-prediction.jpg). |

The matching actual-output interpretation is adjacent to Console, only after the complete matrix and optional slice agree with the independent CPU reference for the exact current source. An unexpected result reports a mismatch and the expected probe instead of a success claim. Typed prediction remains optional.

The **native notebook** uses the same output-prediction helper as the browser for starter, exact slice and custom source. Source-reasoning task explicitly uses the address calculation rather than program output; the edited-slice task asks what the extra print will show; the edge task distinguishes paper calculation from the printed actual matrix. The actual downloaded notebook prompts for all six case/source combinations and four observed Console checks are in [predictions.json](predictions.json); [reproducible harness](../review-predictions.mjs). No native GPU execution claimed.

## Finding 2 — name coalescing

At the first sector comparison, the lesson defines **coalescing** as grouping a warp's memory accesses so an instruction can use fewer sectors when addresses are close. The existing visible limitations distinguish modeled single-instruction sector grouping from memory transactions and physical traffic or timing. The recap uses the term again and separates memory grouping from the computed transpose values. [Definition screenshot](coalescing-definition.jpg); recap visible in the [narrow Console](narrow-slice-console.jpg) and complete pages.

## Verification

- [Complete clean-checkout regression](regression.txt): **69/69** on the exact tested source; no skipped or failed tests.

- [Focused regression](focused.txt): 5/5. Tests cover both exact input/output coordinate probes and known slice/custom source, browser case independence, withdrawal, actual wide/narrow runs, notebook prompts and analytical-task distinction. Original numerical model tests preserved.
- [Actual simulator runs](experiments.json), [stdout](runs.txt): both starter shapes and both exact slice edits match the independent CPU reference.
- [Six actual browser notebook exports and four Console comparisons](predictions.json), [stdout](predictions.txt): prompt/interpretation captured from rendered app, not simulated UI results.
- [Whole course replay](replay.txt): all 38 pristine cases and 51 authored instructions checked again, [all 96 records byte-identical](replay-sha256.txt). The original authored exercise action text and original ledger are unchanged.
- [Runner test](runner.txt): 1/1 with actual compiled kernel and GPGPU-Sim against the exact built source.
- [Notebook tests](notebooks.txt): 8/8, 38/38 exports; [CPU-only PTX](ptx.txt) all 17 lesson kernels and supplemental labs.
- [Offline update](offline.json), [stdout](offline.txt): real two-tab pinned older release, explicit restart, preserved source, predictions and completion, actual offline simulator output, all 42 media hashes unchanged.
- [Rendered checks](rendered.json), [stdout](visual.txt): inspected Chromium 159 rendered pages; ten 320/390/820/1024/1440 width/theme combinations, no axe A/AA findings, 200% native browser zoom, source geometry and actual preserved learner journey. [Full-page contact sheet](page-contact-sheet.jpg), [390 light](390-light-full-page.jpg), [390 dark](390-dark-full-page.jpg), [820 light](820-light-full-page.jpg), [820 dark](820-dark-full-page.jpg). Prior accepted Lesson 1 reference-gate layout and controls were not changed.

No physical device, human assistive speech, narration listening, native GPU performance, physical sector measurements or learner study were performed. Findings are addressed for independent review, not self-approved. #66 remains separate.
