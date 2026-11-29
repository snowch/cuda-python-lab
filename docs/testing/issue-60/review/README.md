# Transfer source-order and preview review

[Follow-up preservation evidence](../preservation/README.md) documents the CI-matching Chromium investigation and the narrow test-only correction requested after the teaching review.

[Independent review of 9f12d8b](https://github.com/snowch/cuda-python-lab/pull/61#issuecomment-7247670859) · [Issue #60](https://github.com/snowch/cuda-python-lab/issues/60)

Application source tested at `72f0f44aeaeb00d5fb1a98e316dbf0abb232022b`. The original recording remains available.

## 1. Follow host creation and upload in source order

The original trace showed both host arrays after the first host step, even though `y_host` is created after the x upload. The revised trace has a distinct step for each host creation and upload. The highlighted line and named buffers correspond to the state immediately after that operation.

| Highlighted operation | Host | Device | H2D for 33 / 8 elements (bytes) |
| --- | --- | --- | ---: |
| Create x_host | x_host | — | 0 / 0 |
| Copy x | x_host | x | 132 / 32 |
| Create y_host | x_host, y_host | x | 132 / 32 |
| Copy y | x_host, y_host | x, y | 264 / 64 |
| Allocate out | x_host, y_host | x, y, out | 264 / 64 |

Device-to-host payload remains zero in all five stages. The output allocation does not increment the copied-byte total. The later guard, kernel read/write, copy-back and print stages retain their source anchors and counts. The full 10-stage sequence is reversible.

The regression follows the first five states forward and backward for both starter cases and checks exact host and device membership, highlighted source and each directional total. The rendering harness also checks that the highlighted line is within the local code panel. It captures those five states in light and dark at 320, 390 and 820 CSS pixels for both cases, giving 60 measured images. The archived worked panels are crops of actual full-page captures, taken from the document top to keep fixed navigation outside the crop. [Regression](../../../../tests/transfer-trace.test.mjs) · [State observations](source-order.json) · [All 60 captures](screens/source-order.zip) · [320px source order](screens/phone-33.jpg) · [820px source order](screens/tablet-8.jpg)

## 2. Preview the complete changed block

The preview now shows the contiguous source from initialization of the logical byte counters through the loop, array print, byte-count print and return. Its label names the displayed section, which follows the buffer allocations. The full Python remains in the editor. The browser regression compares all 12 proposed blocks with the supported programs and verifies the exact sequence of both print statements and the return. [Preview](screens/390-preview.jpg) · [Actual Console](screens/390-result.jpg)

## Revalidation

The 16 simulator experiments, 96-record guided replay, both saved-work and offline migration paths, and the complete five-width visual harness were rerun on the corrected application source. The program ledger matches the original exactly. The original native and notebook checks are supplemented by the PR workflow. [Focused tests](focused.txt) · [Simulator log](runs.txt) · [Replay log](guides.txt) · [Offline verification](offline.json) · [Rendered checks](rendered.json) · [Full rendered journey](screens/journey.zip) · [Unchanged ledger hashes](hashes.txt) · [CI](https://github.com/snowch/cuda-python-lab/pull/61/checks)

The memory panels contain no connectors. Chromium, axe, keyboard and touch emulation, and actual Chromium 200% zoom were used. Physical Android, screen-reader speech, native GPU performance, human listening and uncoached learner evaluation remain unverified.
