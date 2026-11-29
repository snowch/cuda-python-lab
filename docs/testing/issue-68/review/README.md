# Warp-divergence review corrections

Production commit `c2a771d65a85932271aa99d7a3fb1798cd777001`. Tested against the two findings on reviewed head `f2917871d8e06d6132d364de9ccaabafbac0cac5`. [Review](https://github.com/snowch/cuda-python-lab/pull/69#issuecomment-7252324118) · [Issue #68](https://github.com/snowch/cuda-python-lab/issues/68)

## Predict before checking the lane model

The analytical question precedes a collapsed **Check lane counts and masks** disclosure. Both warp grids accept direct selection while the disclosure is closed. Enter opened the alternating comparison, and touch opened the grouped comparison. Each case switch closed the disclosure and retained the saved notes and source for each case. The 10 width-and-theme combinations passed the focus, scroll, and target-size checks. [Rendered checks](rendered.json) · [Case-switch measurements](case-switch.json)

| Viewport | Alternating signs | Grouped signs | Output prediction beside Run |
| --- | --- | --- | --- |
| 390 light | [Question](screens/390-light-alternating-predict.jpg) · [Reveal](screens/390-light-alternating-masks.jpg) | [Question](screens/390-light-grouped-predict.jpg) · [Reveal](screens/390-light-grouped-masks.jpg) | [Prediction](screens/390-light-output-predict.jpg) |
| 390 dark | [Question](screens/390-dark-alternating-predict.jpg) · [Reveal](screens/390-dark-alternating-masks.jpg) | [Question](screens/390-dark-grouped-predict.jpg) · [Reveal](screens/390-dark-grouped-masks.jpg) | [Prediction](screens/390-dark-output-predict.jpg) |
| 820 light | [Question](screens/820-light-alternating-predict.jpg) · [Reveal](screens/820-light-alternating-masks.jpg) | [Question](screens/820-light-grouped-predict.jpg) · [Reveal](screens/820-light-grouped-masks.jpg) | [Prediction](screens/820-light-output-predict.jpg) |
| 820 dark | [Question](screens/820-dark-alternating-predict.jpg) · [Reveal](screens/820-dark-alternating-masks.jpg) | [Question](screens/820-dark-grouped-predict.jpg) · [Reveal](screens/820-dark-grouped-masks.jpg) | [Prediction](screens/820-dark-output-predict.jpg) |

The output prompt asks for the first two printed values and the per-block negative-output counts available after adding the print. Chromium compiled and ran both starters and both count edits in GPGPU-Sim. All 64 values in each run matched the independent scalar reference. The two count edits printed `16 16` and `32 0`. The Console identifies the result the program actually printed and directs mixed-warp analysis to the lane model. The run records include complete source, stdout, and PTX for each case and edit. [Alternating starter](screens/390-light-alternating-starter-console.jpg) · [Alternating count](screens/390-light-alternating-count-console.jpg) · [Grouped starter](screens/390-light-grouped-starter-console.jpg) · [Grouped count](screens/390-light-grouped-count-console.jpg) · [Run records](rendered.json)

## Explain lane participation and the count

The recap explains how executing instructions for one path can leave other lanes idle and how a uniform warp avoids that effect. The experiment explains that positive `0.25` preserves the negative sign and the other path copies the input. Those rules make the printed negative-output count a count of lanes on the negative path in this kernel. The notebook recap carries the participation explanation. Its hardware investigation keeps native timing separate from the functional check. The browser preserves the exact-run PTX evidence and explains that native SASS can differ. [Recap](screens/390-dark-recap.jpg) · [Count instructions](screens/390-light-experiment.jpg) · [Notebook and CPU-only PTX log](native.log)

## Regression and limits

- Compared the rendered journey with Lesson 1 at 390 and 820 CSS pixels in both themes. Ran the full 320/390/820/1024/1440 matrix with reduced motion, direct lane selection, and no horizontal overflow or axe A/AA violations. Tested native 200% browser zoom in both themes. [Rendered measurements](rendered.json)
- Repeated the merged-main offline upgrade with the old grouped draft, prediction, completion, and real stdout. Verified the source identity warning, both undo paths, stale output, a new offline count run, and all 42 retained media files. Ran the custom multiplier and verified its output, model withdrawal, and exact notebook source. [Offline upgrade](offline.json) · [Custom run](custom.json)
- Full browser regression, real runner integration, and all 96 guided records were checked against the versioned ledger. [Browser tests](npm-test.log) · [Runner log](runner.log) · [Guided replay](guided-replay.log)

Physical-device and screen-reader checks, human listening, learner evaluation, and native NVIDIA GPU execution remain unverified. The browser run and CPU-only PTX check establish functional behavior. The reviewer recommended Sol at medium or high effort for these corrections. The execution environment does not expose a verifiable model or effort setting.
