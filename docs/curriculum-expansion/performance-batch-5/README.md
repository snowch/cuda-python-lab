# Performance foundations — staged batch 5 (#145)

Pinned accepted main: `91ed2888821ddfbf2ededa90a929d068c41745cb` (PR142 merged; includes PR140). Owner/D release #145. Five chapters are implemented in one isolated staging branch; **not deployed, not yet execution-verified**. No production files or shared runtime modified. This batch is prerequisite work for cooperative matrix operations, attention/KV and token routing, not a new timing backend.

## Integration manifest

| Route | Accepted prerequisites | Calculated model | Full program and independent expected result |
|---|---|---|---|
| registers | warp-eligibility, vector-add, reduction | live values and last use, illustrative group resource budget | four integer terms, chain/tree; equal complete outputs, safe subtraction counterexample, held-out tuples |
| primitives | warp-eligibility, mastery-hierarchical-reduction | participant masks, legal source lane, ballot/vote, pair reduction with carry | single-thread masked aggregate reference, explicitly not a warp primitive; separate uniform 32-lane shuffle/ballot/all/any/activemask probes |
| streams | transfers, warp-eligibility, mastery-stable-compaction | three engine queues, event record/wait and missing-wait diagnosis, buffer lifetime | two separate-buffer transforms in either order; same complete output, safe factor change, held-out arrays; no actual browser overlap claim |
| benchmark | warp-eligibility, streams, cache-reuse | illustrative same-boundary sample distributions and comparison rejection | optional real-GPU native-measure.py, independent full CPU reference, warmups and alternating matched kernel/event vs host boundary samples; no native timing claimed |
| roofline | cache-reuse, registers, benchmark | useful byte/FLOP counts, ridge and ceilings in decimal units | precision-neutral algorithmic recurrence on float32 storage, independent closed-form result, safe wrong constant, held-out step count |

Each chapter exports title, prerequisite, explanation, scenarios and fixtures; the four executable modules export program(f) and expected(f). chapters.mjs exports registry, exact program/expected, blankProgram, probes and mountModel. Integrate in the existing course shell after staged prerequisites actually become active. Keep model steps close to the question; full editor, Run, Console and local feedback together. Use complete worked and guided editable sources, independent held-out blank kernel with unchanged supplied host; preserve prediction/case-specific drafts, safe source admission and exact source/case/run/shape/dtype identity. Optional solution recipes after workbench; do not expose independent solution in default editor. Use existing download/notebook/export and offline recovery; benchmark can be a conceptual browser lesson with native script download, not a mock executable GPU timing result. Store typed prediction through existing shell, not a new storage schema. No legacy-only compatibility needed.

## First-use and design review

| New vocabulary | Visible initial explanation before action | First learner comparison |
|---|---|---|
| register, live range, spill, virtual vs physical | named temporary and last use, 64-slot teaching budget with small groups explicitly not real warps | 4/8/16 registers per thread, then two-slot live-value case |
| lane, active mask, shuffle, ballot, vote, legal source | four lanes with mask 7 and explicit bits, legal pair reduction with carried lane | change participant mask, then only lane 1's predicate; predict ballot/count and masked sum |
| stream, event, DMA, pinned host memory, lifetime | per-batch upload/kernel/download and named separate engine assumptions | one vs two streams; explicit producer event vs missing wait, early reuse diagnosed only in model |
| warmup, event, end-to-end, median, range | matched boundaries, small explicit illustrative samples | compare like with like; reject mixed boundaries and consider outlier |
| arithmetic intensity, FLOP, useful bytes, ceiling, ridge | one float32 load/store, 8 useful bytes, defined count, decimal units | work vs bandwidth change; held-out intensity and ridge |

Read pinned AGENTS.md and docs/course-design-guide.md; applied prerequisite-first definitions, specific cases, local prediction before reveal, one Previous/Next/count group, readable case buttons (no dropdown), compact two-column text tables, no connector diagrams. No separate production site. Text equivalents are the actual model rows, not generated traces. Design/learning skill access not independently available in this connector authoring environment; performed direct source/first-use review. Actual staged responsive screenshots and keyboard/touch evidence pending handoff. Final integrated Lesson 1 comparison (390/820 both themes and full 320/390/820/1440 matrix, 200% zoom, keyboard/focus, continuous flow, root fit and state/export/offline) belongs to separate A integration.

## Native measurement reproduction (optional; unexecuted)

Run `python native-measure.py` on a supported installed native GPU environment; `--streams` checks separate-buffer native stream correctness only. The default measurement records raw matched samples, CPU correctness, GPU/CC, OS/Python/NumPy/Numba, installed binding package versions, CUDA driver/runtime API versions, read-only `nvcc --version`, `nvidia-smi`, and Jetson `/etc/nv_tegra_release` if present. Unavailable APIs/commands are explicitly recorded. Retain these outputs to reproduce the hardware/software environment. Host timing includes allocations, transfers, kernel and synchronization, but excludes correctness comparison and deallocation. Event dependency model is conceptual; the separate native stream demo checks lifetime, not overlap or cross-stream performance. No native execution requested.

## Evidence classification and limits

- The browser host bridge at the pinned main exposes jit/to_device/device_array and no-op synchronize, not native streams/events or pinned host memory. The streams functional program intentionally uses existing synchronous launches; its model ticks are hypothetical, not observed timings.
- Warp primitive probes name all 32 lanes uniformly and use a participating source lane. Probe support is **unknown** until genuine execution; full mask in signed int32 is -1. A failed capability probe is kept separately, never counted as a passed functional case. No unsafe inactive-lane read is submitted.
- #87 accepted PR110/112 conditional GO only for bounded desktop timing research; no production/mobile timing default or physical fidelity. #106 PR115 GO only for bounded explicit diagnostic records; not a live debugger/general sanitizer. This batch makes no timing-model counter, actual scheduling, physical register, occupancy, DRAM traffic, native or learner efficacy claim.
- Independent fixture/model tests are authored, not yet run. 16 prescribed functional sources, 5 separate capability probes, and one native script. Browser harness is adapted from accepted #141 exact-source editor/WASM test (no simulator substitute); captures exported source, new durable run ID, complete stdout/shape/dtype, matching displayed result, oracle/observed/counterexample, raw errors and optional stored PTX for registers and roofline. Float32 storage does not prove intermediate precision: counted algorithmic work uses a hypothetical fixed-format peak, and actual instruction precision remains unverified without attributable PTX. Model UI harness exercises all five chapters at four widths in both themes, including final held-out values. Native script intentionally refuses CUDASIM; no native execution requested in this handoff.
- Connector authoring only: local container has Node but no accessible checkout/gh or installed course assets; do not fabricate test results. GPT-6.2 variant/effort unknown. All test results and raw screenshots must be attributable before READY_FOR_REVIEW.

## One bounded execution-only handoff (after D authorization)

Use a separate isolated checkout of exact draft head specified in PR comment. Use existing installed dependencies and existing browser, no new paid runner/workflow, no production edits, no competing A workspace. Set two new external, **nonexistent** evidence paths. Keep logs and hashes; stop on first unexpected functional/setup failure. Probe compile/runtime errors with matching persisted source/run identity are capability findings, not functional successes. A success with unexpected probe output is a failure to investigate, not support.

```sh
set -eu
test "$(git rev-parse HEAD)" = "$EXPECTED_HEAD"
p=docs/curriculum-expansion/performance-batch-5
sha256sum "$p"/*.mjs "$p"/native-measure.py "$p"/README.md
node --version
python --version
for f in "$p"/*.mjs; do node --check "$f"; done
python -c 'import pathlib,sys; p=pathlib.Path(sys.argv[1]); compile(p.read_text(),str(p),"exec")' "$p/native-measure.py"
node --test "$p"/model.test.mjs
npm run build
E145_EVIDENCE="$E145_EVIDENCE" node --test "$p"/browser.test.mjs
E145_UI="$E145_UI" node --test "$p"/model-ui.test.mjs
```

Capture full logs/statuses, environment versions, manifest/release identity, all exact generated source files and raw run records, probe diagnostics, available actual PTX, and all UI screenshots/geometry. Inspect 320/390 and wider screenshots. Preserve original failed invocation if any. No native GPU run required, no repeated earlier-batch tests. E reconciles evidence against current head, resolves actionable findings on this branch, then posts exact-head READY_FOR_REVIEW and CI; D alone approves and SHA-guards merge. Ordinary course CI does not execute the isolated tests automatically. Staging merge does not equal production integration.
