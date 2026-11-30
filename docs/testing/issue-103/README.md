# Issue #103 — browser execution timeline and local trace export

Scope: [#103](https://github.com/snowch/cuda-python-lab/issues/103), workstream A, accepted #102 baseline `08bc7e0a5b15f52d7eb081d086777ad501fdb652`. Tested application commit `c7575bc5413c15ec2c1463c42593bbe1ed052a38`. Lesson 2 only; no research #87, timing-simulator, full Perfetto engine/UI, native Nsight conversion, or debugger changes.

## What gets recorded and why

- **Real observations:** on the window, request-to-terminal elapsed interval (including queue/dispatch/reply); in the Python worker, toolchain load/reuse, actual accepted bridge requests for staged array allocation / copy-to-device / copy-to-host, compiler invocation and exact same-kernel/signature reuse within one run, functional module load, actual simulator allocate/upload/download and launch ABI calls, worker termination outcome. A runtime prepared before a run is marked reuse; a queued run's window interval includes waiting, but operations of the preceding manual preparation are not attributed to that run.
- **Difference between requests and actual operations:** Python bridge staging IDs 0, 1, 2 link requested 12-byte arrays to later simulator allocation/upload, even when initialization is deferred. Copy-to-host can read staged data without invoking simulator download. A native device-array request is distinct from an explicit copy-to-device request. Requested byte counts are not physical DMA, bus traffic or bandwidth. Temporary ABI packet allocation and uninstrumented Python work are not represented as individual events; no inference fills gaps.
- **Clock / identity:** version 1, monotonic `performance.timeOrigin * 1000 + performance.now() * 1000` rounded to integer microseconds, translated by the window request origin. Worker spans are non-nested and ordered; markers have no duration. Clock rounding permits ties and zero measured intervals. The window interval is separate and includes dispatch/reply latency; it is not a second GPU track. Cross-realm translation can have browser rounding uncertainty; do not infer concurrency or GPU overlap. No actual native hardware timing, hardware counters or simulated cycles. Each result attaches exact existing source/case/run ID; export adds SHA-256 of the exact source (not source content), version, status, complete/overflow, clock/provenance, per-event sequence and buffer/compilation/launch attempt IDs. Synthetic pid/tid 1/1 window and 1/2 worker distinguish logical tracks, not OS thread IDs.
- **Bounded / terminal:** at most 80 worker events plus window interval/terminal marker, streamed finite property schema without arbitrary source/array contents. A failed compiler call consumes a distinct correlation ID, even if Python catches it and launches a different kernel. Terminal summary verifies count/order and finish marker; missing/invalid/overflowed trace or cancelled worker is honestly incomplete. Cancellation does not change prior saved stdout/PTX/result; its incomplete attempt trace exists in the current view until next run or leaving the lesson. Old records without traces remain usable; source/case edits withdraw the trace/export until current Run. Failed attempts may have a complete *record* of failed execution (not a successful program). No changes to the original successful launch-report semantics.
- **Local export:** Chrome Trace Event file uses `X` spans, thread-scope `i` markers, `M` track labels, microsecond ts/dur, metadata and safe bounded event args. No source, stdout, Python array contents, scripts, external runtime library or automatic upload. Optional external link is voluntary. The app needs no network for download; actual offline experiment verifies this.

## First-use and instructional/design review

Applied Frontend Design and Instructional Design guidance recorded in AGENTS.md and course design guide. Kept theme tokens and source/Console evidence local; no ornamental graphic, artificial duration bars, fixed-width chart, second selector, mandatory horizontal movement, or dashboard. Lesson 1's worked example requires one chronological Previous/Next pair; this observation sequence is all already executed, so the real events are directly tappable in an accessible ordered text list. Each button exposes start, duration *or* marker, safe correlation fields, then local What/Why under the selected row. A learner can read the whole ordered sequence without selecting anything. Native focus ring and expansion stay local (actual touch/keyboard and scroll checks). No new connectors.

| Concept | Prior preparation or first visible explanation | First use |
|---|---|---|
| Host, device, copied result | Lesson 1 store/copy/print, then Lesson 2 exact three-element program, source model and accepted launch report | Console stdout remains primary and is interpreted before timeline |
| Timeline, cold/warm | Optional Console disclosure defines sequence and asks run then rerun, compare disappearing setup and changed 2×2/1×2 launch | Actual load vs reuse marker; warm still compiles the kernel and creates/loads its simulator module |
| Monotonic clock & duration | Explanation says browser clock runs forward independent of wall-clock changes; separate window and worker, not GPU time or cycles | Explicit start since Run requested, elapsed measured call, 0 below resolution, marker no measured duration |
| Compiler/PTX/load | Compiling translates kernel to intermediate GPU instruction format; loading makes it usable in simulator | Actual compiler/loader entries; within-run reuse has separate ID and marker |
| Buffer / staged request / materialisation | Buffer is array storage, ID links requests to simulator operations; copy request is not physical GPU transfer | Tap copy request or actual allocator/upload/download; compare equal 12-byte requests with changed launch dimensions |
| Launch/termination | Existing lesson's grid/block definitions, actual launch report and stdout preserve outcome | Actual ABI launch interval and geometry; failed / cancelled / stale states explicitly distinguished |
| Chrome trace / viewer | Optional export note explains local file, what is included, and no automatic upload; translated browser tracks, not GPU overlap | User downloads JSON or chooses external Perfetto viewer voluntarily |

Continuous actual path: outline → Lesson 1 final store/copy/print worked state → Lesson 2 source, saved prediction, Run, Console, optional timeline; tap compiler/copy/launch, repeat warm, change 1×2 using existing direct launch/preview/apply, stale trace hidden until Run, output [11,22,0], new trace. Next lesson remains grid-stride with its existing logical index loop. No notebook lesson claims that browser event data are captured by native GPU notebooks; notebook source/export remains unchanged.

## Actual focused trace evidence

The [focused test log](focused.log) and [raw exact-source traces](runs/runs.json) were produced at the tested application commit using Chromium 156.0.8078.79. Nine real attempts, independently checked for exact source hashes, run/case identity, observed nonnegative intervals, sequential worker ordering, output, dimensions, and actual JSON export. A distinction is made between application result/source/PTX evidence (test artifacts) and exported trace files (metadata only).

| Attempt | Observed result | Evidence |
|---|---|---|
| Cold | [11,22,33] | Toolchain load; one compile/load/launch (2×2); three requests each 12 B and three actual allocations/uploads, one copy-to-host request/download |
| Warm | [11,22,33] | Toolchain reuse marker; kernel still compiled within the new run |
| Change to 1×2 | [11,22,0] | Same staged bytes; launch geometry changes; stale export withdrawn until new run |
| Repeated kernel | [11,22,33] | Two actual launches; one compile and same-signature cache-reuse marker |
| Caught compile failure | [11,22,33] after reported caught compiler error | Failed compile ID 1 followed by successful compile ID 2 and launch ID referencing compile 2 |
| Staged, no launch | [4,5,6] | Device-array request, explicit copy-to-device and copy-to-host requests, no actual simulator allocate/upload/download/launch |
| Python failure after launch | Console traceback | Worker record complete but status failed; launch happened, not a successful overall program |
| Cancel after real launch started | Interrupted | Received worker events only, window cancelled, incomplete; prior saved failure/result unchanged |
| Recover | [11,22,33] | Fresh runtime load, new run ID; reload retains exact trace and download |

[Independent actual Perfetto import](perfetto/perfetto.json), [SQL check script](perfetto-check.py), raw SQL CSVs + stderr. The tool is the actual official standalone Trace Processor (v59.1-1e9c61e98, RPC API 14), obtained from https://get.perfetto.dev/trace_processor. No dependency added to the app. All nine JSON files loaded locally; compared every non-metadata event's name, timestamp and duration in ns, and thread ID against the exported µs JSON multiplied by 1000. All 153 slices matched, including request/cancel markers; order ties may be reordered by importer but sequence IDs remain in JSON. No claim of desktop Perfetto UI interaction or native GPU profiling. For the nine focused runs, actual window request durations were 7,277.900 ms cold, 1,140.100 ms warm and 476.700 ms after changing launch; see the imported per-file counts and times. Browser durations in these logs vary with host load and are not benchmarks. No file upload.

## Rendered and offline verification

[Visual matrix](visual.json), [screenshots](screens/), reproducible [script](visual.mjs). Actual Chromium visual run at exact application source: 10 width/theme pairs (320/390/820/1024/1440 both), 200% actual Chrome zoom both themes (DPR 2), timeline min tap target >=44 CSS px, no root/panel/label overflow, zero scoped axe violations, direct tap/Enter focus and scroll check. Personally inspected phone/tablet both themes current timeline and Lesson 1 reference, warm/changed/near-Console/stale and zoom states. Outline and next lesson screenshots present. Actual current UI runs 2×2 cold/warm and 1×2; same source outputs and actual launch report; no screenshot mocks. The earlier #102 accepted screenshots are available at `docs/testing/issue-102/screens/` for baseline comparison.

- [Terminal evidence](terminal.log), [three terminal trace imports](terminal-perfetto/perfetto.json): separate actual 100-copy-request source finishes with [1,2,3] and capped 80 received worker events; export reports completed program, incomplete overflow. Failed and cancelled short programs show explicit terminal state and previous output preserved. Terminal screenshots are archived. The three additional files import to 89 slices with exact name/time/duration/track parity, for 242 slices across 12 files.
- [Offline browser evidence](offline.json), [log](offline.log), [actual notebook](offline-export.ipynb), [script](offline.mjs): installed current release, switched context offline, ran 2×2 and 1×2, exported three matching local JSON traces and re-exported saved trace after reload. Verified current/stale and restore/undo, preparation undo, saved prediction/completion, unrelated Lesson 1 note, all 42 media and all three timeline assets cached (162 cached entries).
- [Release comparison](release-comparison.json) against accepted #102 tested payload: exactly three small timeline asset additions, no files removed; all 42 media and 14 runtime binary/package assets unchanged. Existing runner/compiler bridge source is instrumented, not replaced.

## Regression and remaining limits

- [Guide replay](guide.log), [raw 94 records](guided-runs.jsonl) and [comparison](guide-comparison.json) — actual whole-guide replay at this source commit. All 94 keys, source hashes, individual raw outputs and complete ledger bytes match #102 (SHA-256 identical). No historical evidence edited.
- [Notebook checker](notebook.log): 8/8, all 36 exports, all authored starts and references. [Native/PTX compile](native.log): 17 course kernels and additional native investigations/compiler lab (CPU-only, no physical GPU).
- [Full regression](npm-test.log) 111/111 tests passed, zero skips/failures/cancellations; [real Numba/GPGPU-Sim runner](runner.log) 1/1 passed. Earlier in-progress regression runs were deliberately stopped to correct wording and strengthen compilation correlation after a caught failure; initial targeted test exposed a reload disclosure-state assertion (the app restored the open disclosure, and the test inadvertently closed it). The final targeted run and final suite use the corrected assertions and application commit.

The UI is a discrete educational sequence (the actual operations are serial in the worker). No measured native GPU timings, DMA, overlap, scheduling, occupancy, hardware counter or device-performance claims; no real mobile device or learner study. Trace Processor SQL import was actually executed, but desktop Perfetto viewer interaction and native NVIDIA tools were not. No external profiling engine shipped, no application changes outside the bounded pilot. Recommended Sol/high configuration; actual variant/reasoning effort cannot be independently verified in this session.

Reproduce from the PR checkout; its executable payload matches the tested source commit, with evidence separately committed:
```sh
export PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium
npm run build
TIMELINE_EVIDENCE=/tmp/issue103-runs node --test --test-timeout=180000 tests/execution-timeline.test.mjs
node docs/testing/issue-103/visual.mjs /tmp/issue103-visual /path/to/axe.min.js
node docs/testing/issue-103/offline.mjs /tmp/issue103-offline
node docs/testing/issue-103/terminal.mjs /tmp/issue103-terminal
python docs/testing/issue-103/perfetto-check.py /path/to/trace_processor_shell /tmp/issue103-runs /tmp/issue103-perfetto
python docs/testing/issue-103/perfetto-check.py /path/to/trace_processor_shell /tmp/issue103-terminal /tmp/issue103-terminal-perfetto
GUIDE_EVIDENCE=file:///tmp/issue103-guide/ node docs/testing/issue-45/run-guides.mjs
npm test
npm run test:runner
python tests/test_notebooks.py
python scripts/check_native.py --ptx --cpu-only
```
