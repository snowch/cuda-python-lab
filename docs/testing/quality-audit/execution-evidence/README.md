# Execution evidence for Quality issue #58

This execution-only handoff uses the audit at PR #62 head `87c75925acf3f907b57bfb821e88edc9b3f39ce7`. The pinned baseline is `0fe3126a994580be3a40bb035face9df106cf95b`. The separate main capture is `f024391d731ff930c533e3df5892a823cadaef77`. I built and served both from clean detached worktrees. The manifests served over localhost match their saved files byte for byte. Neither manifest includes the audit directory. [Baseline release](manifests/baseline-release.json) · [Main release](manifests/main-release.json) · [Versions and hashes](manifests/environment.log) · [Owner handoff](https://github.com/snowch/cuda-python-lab/pull/62#issuecomment-7259246759)

## Capture coverage

Each matrix contains 112 of 112 configurations, with no remaining cases. All 224 fresh starters report “Ran in GPGPU-Sim.” The Console text matched across all 112 paired configurations. The records contain no page errors or root horizontal overflow. The archive check matched three captured PNGs per configuration and verified every batch checksum. [Archive verification](archive-verification.json)

The fresh matrix used four CSS widths (320, 390, 820 and 1440), both requested themes confirmed against the DOM, and reduced motion. Each configuration used an isolated browser context. The collector captured full-page initial and result images, focused Run images, one Tab, visibility/disclosure, clipping and overflow observations, real simulator status/stdout, and errors. The collector leaves the first-run introduction in its authored state. The supplementary journeys dismiss it with the keyboard before photographing the Console. [Exact configuration coverage and raw signal register](coverage.json) · [Matrix raw observations and screenshot archives](matrix/)

The supplementary traces cover keyboard navigation from the lesson heading to Run, 200% Chromium browser zoom, task preparation and Undo, draft and prediction preservation after reload and switching cases, stale output and an intentional host exception. I inspected representative original screenshots from both builds. Transfer and scan step controls preserved focus and scroll in both themes at 390 and 820 CSS px on the tested main. The scan and softmax excerpt trials distinguish intentional local scrolling from root overflow. Each build also ran a post-copy print edit on the default case for all 14 lessons at 390 CSS px. Those records retain the source, PTX, stdout and the visible Console. [Supplementary traces and screenshots](supplement/)

The 14 paired edited runs also produced identical Console output text from Python. Several current lesson views add source-specific interpretation around that output. The fresh collector recorded closed ancestors for the older guided text in eight revised lessons. The current build supplies a separate visible practical there. The raw disclosure signal by itself does not establish an inaccessible required task. The baseline clipping classifier reported a locally scrollable histogram figure at the two narrow widths. [Edited Console comparison](supplement/edited-console-comparison.json)

The original `npm test` entry point passed all 60 tests on the baseline and all 86 on main. Each suite ran in a separate detached worktree at the corresponding build SHA. [Baseline suite](regressions/baseline-npm-test.log) · [Main suite](regressions/main-npm-test.log)

An early keyboard driver ran ordinary Tab in the editor, which indents. The displayed Escape then Tab shortcut successfully moved focus to Run on the retry. A second driver checked for Undo before the asynchronous Prepare completed. The successful run waited for the actual control. The failed attempt logs are retained. A provisional fusion allocation flag in the journey driver only searched for `cuda.device_array`. The separate exact-source comparison identifies the retained `cuda.to_device(temp_host)` in both executed programs. [Failed driver attempts](supplement/driver-attempts/) · [Fusion source check](supplement/fusion-source-check.json)

## Observations for the Quality owner

| Candidate | Pinned baseline | Captured main |
| --- | --- | --- |
| Q01 | The fresh Transfers prediction uses float32 and logical bytes before the starter disclosure teaches the four-byte size and explains allocation. The Coalescing prediction asks about 32-byte sectors while the definition and alignment assumption are in the closed starter notes. End-of-lesson explanations exist further down in both lessons. | The Transfers trace introduces four-byte elements before the visible byte-count experiment. Coalescing defines sectors, alignment and offsets in the interactive reading before the practical. The visible practical distinguishes the model from the program. See the paired 390 px screenshots and prerequisite text. |
| Q02 | After the unshifted softmax edit, selecting the wide task opens the wide host with the shared edited kernel. The collapsed summary changes to “Prepare starting program.” It can be opened to Prepare, run and Undo. The earlier case’s saved prediction survives switching back. Tiled transpose also advertises the prepared edge case after unpadding. | The softmax journey still has the named preparation disclosure and succeeds through Prepare, run and Undo. The tested main predates PR #81. On the tiled trace, choosing the edge task after the unpad edit offered the appropriate preparation and recovered the padded program. Discoverability is a separate learner judgment. |
| Q03 | With starter notes open, the scan and softmax excerpts have intentional horizontal scrolling at 320 and 390 CSS px. Keyboard scrolling reached the tail. Some emulated touch drags reached only partway in one swipe. | The current scan worked source fits at both measured phone widths. Softmax retains the old excerpt on this main SHA. Keyboard reached its tail. Measurements and screenshots record touch displacement separately. |
| Q04 | The edited Transfers program printed `132 132 132` under the result. The Console provided the printout and context links, with the authored explanation below. | The same program produced the same output and the Console additionally reports 264 bytes host to device and 132 bytes device to host, with the array check and source-level access counts. The evidence folder also preserves the Console after a print edit in every route to support source-specific review. |
| Q05 | The fusion bypass printed the same output and still created `temp_host` and copied it to the device through `cuda.to_device(temp_host)`. | The lesson still says “Remove an intermediate array.” The two executed sources retain the same allocation path and produce matching output. The code change removes the kernel’s temporary read and write. Allocation size, traffic and performance remain unmeasured. |

Representative screenshots pair the historical Transfers and Coalescing task with the current practical, and compare actual Console output for the same transfer edit. [Baseline Transfers task](supplement/baseline-journeys-complete/transfers-fresh-task.jpg) · [Main Transfers task](supplement/main-local/transfers-390-light-task.jpg) · [Baseline Coalescing task](supplement/baseline-journeys-complete/coalescing-fresh-task.jpg) · [Main Coalescing task](supplement/main-local/coalescing-390-dark-task.jpg) · [Baseline transfer result](supplement/baseline-journeys-complete/transfers-edited-byte-count-result.jpg) · [Main transfer result](supplement/main-journeys/transfers-edited-byte-count-result.jpg)

## Reproduce and inspect

Build each exact release in its own clean worktree, then serve it on its own localhost port. The original audit tool came from the exact PR head and ran without changes.

```sh
npm ci
npm run build
python -m http.server --bind 127.0.0.1 --directory dist 8058
python docs/testing/quality-audit/audit.py --fixture --chromium /usr/bin/chromium
python docs/testing/quality-audit/audit.py \
  --url http://127.0.0.1:8058/ \
  --sha 0fe3126a994580be3a40bb035face9df106cf95b \
  --out /tmp/cuda58-baseline-raw --chromium /usr/bin/chromium --run
```

To reproduce the main matrix, serve the second worktree on 8059 and use its full SHA. Use `--slugs` and `--widths` to repeat batches. A matrix directory contains the raw JSONL and terminal streams, exit status, and all PNGs in a zstd archive. Extract with `tar --zstd -xf screenshots.tar.zst`. The Python helpers in [tools](tools/) produce supplementary journeys and coverage from a local release. The native zoom helper sets Chrome zoom and verifies device pixel ratio 2 before capture.

Raw capture does not establish a verified issue or learning outcome for every screenshot. Touch was emulated and browser focus was observed directly. Physical devices, screen-reader speech, human listening, uncoached learner validation and native GPU behavior remain outside the observed evidence. The Quality owner retains prioritization, any further manual review and the next readiness handoff. The recommended GPT-6.2 Sol and high-effort settings were unverifiable.
