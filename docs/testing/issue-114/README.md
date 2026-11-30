# Grid-stride notebook export · #114

Application commit `be2bf6fe351cc5cf46310343e72f1c71bf9bc917` on accepted main `77a98f3d64164af784c9c54728359c713b522016`. The accepted T04 audit records the original 2 × 4 counting program and its misleading 16-thread export prompt. [Issue #114](https://github.com/snowch/cuda-python-lab/issues/114) · [Accepted audit](https://github.com/snowch/cuda-python-lab/blob/ec09a337c8dc97570b43b8c16c34a8031921675d/docs/testing/quality-audit/tooling-learning/README.md) · [Historical 390 notebook](https://github.com/snowch/cuda-python-lab/blob/bbf91331f799b3be8b610d33ef4d54eb2c75a918/docs/testing/quality-audit/execution-handoff-105/targeted/390-light-grid-stride-count.ipynb)

## Learner-facing review

The repository's Frontend Design and Instructional Design guidance informed the headings and the prediction sequence. The existing visit map already shows why threads 3 and 7 reach index 7. The exported Markdown provides the evidence needed to carry the same reasoning into the notebook.

| Reading order | What each part contributes |
| --- | --- |
| Starter case (reference only) | Identifies the original case and stable ID used for the starter comparison. |
| Current exported launch (from source) | Names the element count, blocks, threads per block, stride value and rule. The launch expression names the function the host calls and its purpose. |
| Loop explanation | Starts from the global thread index taught in Lesson 2. Defines stride as the step to the next index and explains the array-length limit before asking for a prediction. |
| Multiplication | Describes twice the input at each visit. Repeated writes of equal values can conceal visits in the output. Asks about thread visits and the printed value at index 7 or, for seven elements, index 6. |
| Count visits | Starts from zero and defines the atomic addition by what it does. Each visit adds one and preserves increments from different threads. Printed counts describe the counting run. Asks which threads reach index 7 or 6 and what the count will be. |
| Custom Python | Directs the learner to the exported code and asks what the edited program will print. The native checker retains its neutral assessment for custom objectives. |

The heading and prediction share the same exact-source recognition from the existing grid-stride model. The test matrix covers all 30 recognized sources across three fixtures, including both retained multiplication kernels in the host-only count variants. The recognized **launched** counter determines the rule and purpose even when the retained multiplication kernel uses a different rule. Three arbitrary source examples exercise the generic heading and prediction. [Tests](../../../tests/grid-stride.test.mjs)

## Actual downloads and execution

Chromium 159.0.8154.6 through Playwright 1.65.1, 390 CSS px light and 820 CSS px dark in independent default-permission contexts. Each context follows the same learner workflow and saves eight actual notebooks.

| State | Current launch in both Markdown locations | Exact code |
| --- | --- | --- |
| Starter and unapplied multiplication preview | 2 × 8, total-thread stride 16, multiply | Starter |
| Applied multiplication, unapplied counter preview and Undo preparation | 2 × 4, block-width stride 4, multiply | Applied multiplication |
| Applied Count visits | 2 × 4, block-width stride 4, counting | Applied counting program |
| Restore starter | 2 × 8, total-thread stride 16, multiply | Restored starter |
| Arbitrary edit | Inspect the launch in your custom Python | Exact edited launch and comment |

The browser checks both headings, the prediction, exported source and case/task metadata, the unchanged authored cells, touched and keyboard-selected index 7, the Console interpretation, and retained case notes. I inspected the rendered Console and prediction in both phone and tablet courses and read the downloaded Markdown and source. [Phone downloads, screenshots and raw runs](browser/390-light/) · [Tablet downloads, screenshots and raw runs](browser/820-dark/)

All four actual GPGPU-Sim runs report the 2 × 4 launch in the saved runner record. Multiplication printed `out[7] = 16` in each browser configuration. The independent multiplication reference is twice the eighth input, 8. The count run printed `out[7] = 2` in each configuration. Independent enumeration accepts every global thread `t` from 0 through 7 with `t <= 7` and `(7 - t) % 4 == 0`, yielding 3 and 7. Each run's 35 printed values match the independent reference. Record JSON includes exact source, SHA-256, case, run ID, launch, stdout and PTX. [Independent download and run verification](download-verification.log)

## Test boundaries

The build manifest comparison against the accepted #104 test build attributes every payload change to the notebook module and generated index identity. Historical browser interaction and responsive evidence come from the accepted quality audit. The new browser evidence covers the two export journeys above. The earlier matrix applies to the identical interaction assets. Physical CUDA, Jupyter UI execution and learner-study verification remain open. The issue recommends GPT-6.2 Sol High. The variant and reasoning effort for this run are unverifiable. [Release comparison](release-comparison.json) · [Prior interaction archive](https://github.com/snowch/cuda-python-lab/tree/bbf91331f799b3be8b610d33ef4d54eb2c75a918/docs/testing/quality-audit/execution-handoff-105/targeted)

The baseline script compares 33 other starter notebook structures and all 30 recognized plus three arbitrary grid-stride sources against the accepted exporter. Only cells 0 and 3 change for the grid-stride cases. The metadata, setup and checker, exported code and later authored cells compare equal. [Baseline log](baseline.log)

Reproduce:
```sh
npx playwright-core install chromium --no-shell
unset PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
CUDA114_EVIDENCE_DIR=/tmp/issue114-browser npm test
node docs/testing/issue-114/compare-baseline.mjs
python docs/testing/issue-114/verify-downloads.py
python tests/test_notebooks.py
python scripts/check_native.py --ptx --cpu-only
```

The [full local suite](full.log) passed 115/115 on Chromium 159.0.8154.6, including the two new grid-stride tests and the existing runner and offline checks. The [CPU notebook checker](native-notebook.log) passed 8/8 and validated 36 exports. [CPU PTX compilation](native-ptx.log) verified 17 course kernels and native labs. A supplied CPU reference array also verified the [unassessed verdict for both custom downloads](custom-assessment.log).
