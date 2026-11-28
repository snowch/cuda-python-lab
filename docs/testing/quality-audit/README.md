# Independent learner-flow audit (#58) — work in progress

Baseline: [0fe3126a994580be3a40bb035face9df106cf95b](https://github.com/snowch/cuda-python-lab/commit/0fe3126a994580be3a40bb035face9df106cf95b), merged PR #57. This is a post-grid-stride baseline, not a claim that subsequent PRs caused these findings. PR #61 owns transfers implementation; no competing edits. The audit owns only this directory. The requested Sol/High configuration is not verified in this execution environment. No available design/learning plugin skill was listed; applied the repository's approved design criteria directly.

## What actually ran

On 28 November 2026, in the isolated task container: Python Playwright with system Chromium 144.0.7559.96, Node 22.16.0 available. A real Chromium positive/negative **synthetic HTML fixture** exercised the observation function in audit.py. The first attempt exposed a false visible result for closed details descendants (Chrome retained a layout rectangle); the corrected probe explicitly checks closed disclosure ancestry. The rerun passed.

| Observable | Negative fixture | Positive fixture |
|---|---|---|
| Page horizontal overflow | 188 CSS px | 0 |
| Required task text | closed details ancestor, not visible | visible, no closed ancestor |
| Button clipping | 61 CSS px, overflow hidden | none |
| Local pre scrolling | 135 CSS px, overflow auto | 135 CSS px, overflow auto (allowed/review) |

No course page was run or captured in this environment. `git ls-remote https://github.com/snowch/cuda-python-lab.git HEAD` failed with "Could not resolve host: github.com". No checkout or built course was mounted; the connected GitHub API supports source reads/writes, not browser execution against a complete build. Therefore full-course results, screenshots, actual simulator output, 200% browser zoom, complete keyboard journeys and regression run remain **pending**. Do not mark #58 complete on this evidence. No physical device, actual AT speech, or learner evaluation was conducted.

## Source-level candidate register (not rendered defects)

The observations below are based on direct inspection of the pinned app/lesson/guided panel source and the existing roadmap. Confirm current reachability, screen appearance and consequence against rendered states. All are baseline candidates, not new regressions. Reuse existing audit and active issues rather than creating duplicate implementation tasks.

| ID / provisional priority | Reproduction and evidence | Learner impact and bounded correction | Existing scope |
|---|---|---|---|
| Q01 / P1 | Open transfers and coalescing fresh. In [app.mjs at starter-notes](https://github.com/snowch/cuda-python-lab/blob/0fe3126a994580be3a40bb035face9df106cf95b/src/app.mjs#L383-L396), only first intro item is outside a closed disclosure; [course.mjs](https://github.com/snowch/cuda-python-lab/blob/0fe3126a994580be3a40bb035face9df106cf95b/src/course.mjs#L205-L246) puts float32 byte size, allocation semantics, sector definition, aligned base and address mapping in later items. Screenshot pending. | First required byte/sector calculations need definitions hidden in starter notes. Surface only indispensable explanations adjacent to task; do not expose every optional note by default. | #60 covers transfers; #40 M2 later lesson work covers coalescing. |
| Q02 / P1 | Select softmax's first two tasks and third task after the overflow edit; repeat for tiled-transpose after padding edit. [guided-panel.mjs](https://github.com/snowch/cuda-python-lab/blob/0fe3126a994580be3a40bb035face9df106cf95b/src/guided-panel.mjs) places Prepare/Undo inside program-options and dynamically changes summary to advertise the action. Screenshot and fresh/saved journey pending. | Check whether required preparation is discoverable and safe, not whether every disclosure is open. Preserve preview/Undo and saved work. Distinguish existing preparation support from residual discoverability concern. | #40 M1/M2; existing workbench regression suite. |
| Q03 / P2 | Softmax and scan local code excerpts at 320/390: [styles.css](https://github.com/snowch/cuda-python-lab/blob/0fe3126a994580be3a40bb035face9df106cf95b/src/styles.css#L101-L111) uses overflow-x:auto; course.mjs includes long expressions. Screenshot pending. | Local scroll is intentional and not a failure itself. Check complete expressions and whether a touch/keyboard learner can reach the end without losing code context. Prefer readable wrapping for teaching-critical excerpts if needed. | #40 M2, not the corrected #57 grid-stride excerpt. |
| Q04 / P2 | For all post-grid-stride lessons, run starter and an intentional edited program; app.mjs [Console and explanation](https://github.com/snowch/cuda-python-lab/blob/0fe3126a994580be3a40bb035face9df106cf95b/src/app.mjs#L454-L477) contains output, status and links to earlier task/prediction, followed by generic authored-example explanation. Screenshot pending. | Check if current actual output can be interpreted locally; distinguish user-initiated context navigation from forced backtracking. Keep authored model and actual output distinct; add local interpretation only where source/result semantics support it. | #40 M2; #60 for transfer-specific result. |
| Q05 / P2 | Fusion: existing [lesson decisions](https://github.com/snowch/cuda-python-lab/blob/0fe3126a994580be3a40bb035face9df106cf95b/docs/course-audit/lessons.md) identify mismatch between removing accesses and removing allocation. Recheck title and full program. Screenshot pending. | Do not infer lower allocation or speed from matching results; identify actual change. | Existing roadmap M4; not a new issue. |

## Reproduction and remaining work

Use a clean checkout of the pinned SHA, build it using `npm ci && npm run build`, then serve `dist` on localhost with `python3 -m http.server 8000 --directory dist`. Keep the audit tool in a separate checkout/worktree or copy it outside the checkout. Python Playwright is an optional audit dependency (not an application dependency); install in an isolated Python environment, install its Chromium or specify a compatible system executable. Record exact installed versions. Use a new output directory outside dist and never a learner's actual profile.

```sh
python docs/testing/quality-audit/audit.py --fixture --chromium /usr/bin/chromium
python docs/testing/quality-audit/audit.py --url http://localhost:8000/ \
  --sha 0fe3126a994580be3a40bb035face9df106cf95b \
  --out /tmp/cuda-quality-baseline --chromium /usr/bin/chromium --run
```

Without --run only initial/focus observations are collected. Default matrix is 14 routes in course order × 4 viewport widths × 2 requested themes (112 fresh, isolated contexts, reduced motion). Use --slugs and --widths for smaller batches; run with separate output directories. Records include actual DOM theme and geometry, root overflow, clipping classification, disclosure ancestry, disabled state, focus, scroll position, output/status when visible, errors and screenshots. The caller must verify build identity; the supplied SHA is a label, not remote attestation. A visible run output is not proof of successful execution or numerical correctness: inspect status and oracle evidence. The course driver has not been executed against the actual application yet. Captured errors require investigation even if the command finishes.

### Manual visual and journey checklist still required

- Inspect initial, focused, task and result screenshots, then each guided action on a fresh and edited/saved program. Confirm instructions are possible, terms precede their use, and the relevant output is explained locally. Review keyboard sequence from heading to actual Run, not merely the single Tab probe. Exercise local step controls where applicable and compare before/after scroll after focus has settled. Intentional navigation to a target line is not a jump defect.
- Inspect all labels, excerpts, diagrams and tables at 320/390/820/1440 in both themes. Inspect representative actual 200% browser zoom and reduced motion. Check intended local code scrolling with touch/keyboard; do not call it failure merely because scrollWidth exceeds clientWidth. Use the accepted #57 connector geometry checker for connectors; no duplicate geometry algorithm here.
- Confirm saved edits, prediction and case continuity, and current/stale/error output labels on representative transitions in isolated contexts. Run original tests without changing their entry points. Check build/offline asset manifests for absence of this docs directory. The pinned build script explicitly copies listed src/vendor assets, not this directory; no change to package/build/test entry points is proposed.
- Complete screenshots and evidence register with exact route, case/task, width/theme, visible impact and current source SHA. Keep evidence distinct from the historical audit. Review independently before READY_FOR_REVIEW.

The probe does not detect all ancestor clipping, SVG marker collisions, offscreen or obscured focus, effective contrast, accessible-name correctness, or task understanding. DOM rectangles are observations; closed disclosure ancestors and horizontal overflow need contextual interpretation. No automated pass establishes learning effectiveness. This draft must not merge until the actual course audit and evidence requirements are met.
