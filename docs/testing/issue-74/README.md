# Lesson 9 scan verification

Issue [#74](https://github.com/snowch/cuda-python-lab/issues/74). Lesson 1 comparisons and the offline upgrade start from merged main `6fee32a617ee2ff93d7c9432542aa3054244e1eb`. The application tested here is `3d9f168834a872cd042b158c4b839711f51a4fd4`.

## Learner journey

The previous lesson text explained that “one barrier lets the threads finish reading. A second barrier lets them finish writing before the distance doubles.” The new stepper gives each clause a visible state. Select Lane 6, then step from the initial load to the first read. The scratch slot it reads is highlighted, its private `previous` value appears in its tile, and both remain visible through the read barrier. Step again to see scratch change. The write barrier protects the new values before the next distance. At all barriers every lane participates, including padded lanes and lanes below the current distance. At the store only the input lanes write. This is a calculated state of the one-block starter.

The opening defines inclusive and exclusive scans using the same three numbers and relates a scan to the reduction lesson. The learner predicts Lane 6's first read before opening the optional answer. The saved note beside Run instead asks for the actual program output. In the flag case, selecting input 6 pairs its inclusive total of 4 with destination 3. The four positions are shown as input indices `[0, 2, 3, 6]`. Selecting a discarded flag clears the destination emphasis. The Console prints only the running totals. The weighted case uses the same scan with different inputs and hides the flag-position view.

The [Frontend Design](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) review kept the course palette and typography, paired lane and source highlights with an explicit read address, and fit the layer labels inside the smallest tiles. The first 320 px inspections exposed a toolbar shift at the store transition and clipped labels on padded two-digit lanes. A two-row toolbar and roomier tiles resolved these. The [Instructional Design](https://github.com/joelrkohlman/instructional-design/blob/main/SKILL.md) review put a concrete prediction before answer disclosure and separated three learner activities: interpreting a barrier, mapping binary keep flags, and comparing a real program with a CPU reference. Selection, labels, and written feedback show the relationships.

## Rendered review

Like Lesson 1, scan uses one Previous/Next pair with the current step title and count below the code, followed by What/Why. A local code viewport fits the longer kernel while keeping the active statement in view. Direct lane and flag selection expose state without a second stepper or exploration menu.

| Viewport | Lesson 1 | Scan |
| --- | --- | --- |
| 390 light | [Reference](screens/390-light-lesson1.jpg) | [Prediction](screens/390-light-prediction.jpg), [padding](screens/390-light-flags-load-padding.jpg), [read](screens/390-light-flags-read.jpg), [lane values](screens/390-light-flag-read-lanes.jpg), [read barrier](screens/390-light-flags-read-barrier.jpg), [update](screens/390-light-flags-update.jpg), [write barrier](screens/390-light-flags-write-barrier.jpg), [destinations](screens/390-light-destinations.jpg) |
| 390 dark | [Reference](screens/390-dark-lesson1.jpg) | [Prediction](screens/390-dark-prediction.jpg), [padding](screens/390-dark-flags-load-padding.jpg), [read](screens/390-dark-flags-read.jpg), [lane values](screens/390-dark-flag-read-lanes.jpg), [read barrier](screens/390-dark-flags-read-barrier.jpg), [update](screens/390-dark-flags-update.jpg), [write barrier](screens/390-dark-flags-write-barrier.jpg), [destinations](screens/390-dark-destinations.jpg) |
| 820 light | [Reference](screens/820-light-lesson1.jpg) | [Prediction](screens/820-light-prediction.jpg), [padding](screens/820-light-flags-load-padding.jpg), [read](screens/820-light-flags-read.jpg), [lane values](screens/820-light-flag-read-lanes.jpg), [read barrier](screens/820-light-flags-read-barrier.jpg), [update](screens/820-light-flags-update.jpg), [write barrier](screens/820-light-flags-write-barrier.jpg), [destinations](screens/820-light-destinations.jpg) |
| 820 dark | [Reference](screens/820-dark-lesson1.jpg) | [Prediction](screens/820-dark-prediction.jpg), [padding](screens/820-dark-flags-load-padding.jpg), [read](screens/820-dark-flags-read.jpg), [lane values](screens/820-dark-flag-read-lanes.jpg), [read barrier](screens/820-dark-flags-read-barrier.jpg), [update](screens/820-dark-flags-update.jpg), [write barrier](screens/820-dark-flags-write-barrier.jpg), [destinations](screens/820-dark-destinations.jpg) |

The [Playwright harness](inspect.mjs) runs both step sequences at 320, 390, 820, 1024 and 1440 CSS pixels in both themes. It measures the toolbar and lane grid around keyboard and touch actions, checks local focus and scroll, source containment, label fit, root overflow, reduced motion and axe WCAG rules. [200% browser zoom in light](screens/200-percent-light.jpg) and [dark](screens/200-percent-dark.jpg) used Chromium's native zoom setting. The [measurements](rendered.json) and [log](visual.log) record the cases and outcomes. I inspected captured code highlights, lane tiles, destinations and Consoles in Chromium screenshots.
The [navigation check](navigation.log) opened the neighboring histogram and tiled-transpose lessons, returned through the outline, and revealed the local prediction answer by keyboard.

## Numerical evidence

The separately computed stage oracle sums the prefix window ending at each lane, treating indices past the input as zero. For a pass at distance (d), the read and read barrier retain a window of length (d). The update and write barrier produce a window of length (2d). The [independent regression](../../../tests/scan.test.mjs) checks every lane's source address, private value and scratch value at every stage, all barrier participants, and writes only within the output bounds. It also checks the separate destination mapping for empty, all-zero, all-one and mixed binary flags. The browser regression exercises reset, previous, next, phase highlights, saved predictions, source withdrawal, prepare/undo and Restore starter.

| Case | GPGPU-Sim and independent CPU prefix |
| --- | --- |
| Keep flags | `[1, 1, 2, 3, 3, 3, 4]` |
| Weighted counts | `[2, 6, 6, 9, 10, 15, 15, 15, 16, 18, 21, 25, 26]` |

The [exact source, stdout and PTX](rendered.json) include both starter runs. The compiled PTX contains `bar.sync`. The screenshot set includes both actual Consoles at each comparison width/theme, for example [flags](screens/390-light-flags-console.jpg) and [weights](screens/820-dark-weights-console.jpg). CPU-only native PTX cross-compilation is a separate check. Archived browser evidence establishes outputs and instruction emission.

The [96-record replay](guided-replay.log) matched the intact [historical ledger](../issue-68/guided-runs-v2.jsonl) byte for byte. [Full regression suite](npm-test.log) · [Browser runner](runner.log) · [Notebook/export and CPU-only PTX](native.log).

## Offline upgrade

The [offline harness](offline.mjs) installs merged main, saves a custom weighted host program and learner note, runs it offline and plays the archived scan recording's caption. It downloads the scan release and restarts while offline. It reads back the exact source, note, case, completion and previous stdout. Prepare and Restore expose the starter, and both Undo paths recover the exact draft. The restored starter prints the weighted prefix offline. The two scan modules are cached and the same video cue plays across the update. The [manifest and experiment records](offline.json) give the 18,869-byte package increase and SHA-256 for all 42 retained media entries. [Preserved draft](screens/old-draft-after-upgrade.jpg) · [Restored offline Console](screens/new-starter-offline.jpg)

## Reproduction and limits

Build the pinned baseline and application in separate clean worktrees using the repository dependencies. For the notebooks use the pinned native requirements with nbformat and IPython.

```sh
npm ci
npm test
npm run test:runner
python tests/test_notebooks.py
python scripts/check_native.py --ptx --cpu-only
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-74/inspect.mjs /tmp/scan-rendered /path/to/axe.min.js /path/to/baseline/dist
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-74/offline.mjs /path/to/baseline/dist dist /tmp/scan-offline
GUIDE_EVIDENCE=file:///tmp/scan-guides/ node docs/testing/issue-45/run-guides.mjs
cmp docs/testing/issue-68/guided-runs-v2.jsonl /tmp/scan-guides/guided-runs.jsonl
```

Physical devices, screen-reader speech, human listening, independent learner validation, and native NVIDIA execution remain unverified. Touch was emulated. The session did not expose verifiable model and effort settings for the issue's GPT-6.2 Astra/high recommendation.
