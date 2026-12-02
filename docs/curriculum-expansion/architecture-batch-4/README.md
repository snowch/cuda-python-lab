# Architecture and AI foundations — staged batch 4 (#141)

Pinned accepted main: 2113a6af98a9361437a91136aa43f7fdf6b4e42a. D released scope in issue #141 comment 7339200239. This directory is staged, not deployed. The models are calculations, not a simulator or GPU timing data. The real programs use the existing course editor and WASM compiler/GPGPU-Sim; their novel compositions are not verified until the exact-head execution handoff. No shared files modified.

## Integration manifest

| Chapter / proposed route | Prerequisites | Model | Actual program / trusted comparison |
|---|---|---|---|
| What runs while a warp waits? / warp-eligibility | vector-add, grid-stride, divergence | One issue slot, round-robin, 1–2 warps, stated dependency wait | Four signed integer terms, packed 1D input; full int32 output |
| Why do repeated loads sometimes miss? / cache-reuse | coalescing, gather | Named small LRU cache with direct mapped and fully associative cases | Two indexed reads, integer addition; full int32 output |
| What changes when inputs use fewer bits? / mixed-precision | precision, vector-add | Bounded binary16 rounding, ties to even; three-term FP32 versus hypothetical FP16 accumulation | Host-rounded versus original FP32 input, actual FP32 add; separate real FP16 probe |

Each module exports title, prerequisite, explanation, scenarios, fixtures, program(fixture), expected(fixture). chapters.mjs exports mountModel(root,lab), blankProgram(fixture), case registry. Use the current shell, not a second production site. Place local model steps and predictions close to the corresponding evidence, and keep the actual full editor, Run and Console together. For the held-out case supply blankProgram, keep reference and worked solution out of the learner-facing default editor and never accept a saved earlier run. Separate independent scoring from completion; apply the existing narrow supported source admission contract (no arbitrary unsafe edit execution). The teaching model may be explored independently of the actual program; never imply it traces arbitrary source or hardware. Show exact array mismatch index, expected/actual, shape/dtype and source/run identity. Preserve current save/undo, exports and offline integrity. Integrator must verify actual page/lesson-1 comparison, responsive keyboard/touch, both themes, 200% zoom, accessibility and learner work. No compatibility requirement for obsolete routes or schemas.

## Evidence and known limitations

- Four prescribed reference/diagnostic cases per chapter (12 total); a separate exact FP16 storage/widen probe. All are authored, not run. The blank sources are deliberate non-writing starter placeholders, not reference answers or proof of independent learner success.
- Hand-calculated schedules, cache outcomes and integer/floating-point values, independent Python struct binary16 checks, generated Python syntax and UI tests are authored; no execution is yet claimed. The original 17 M3 cases and prior batches are not rerun.
- The host-rounded mixed-precision fallback is pairwise addition, not a multi-term reduction, and does not establish FP16 device support. The separate running-total model starts three accumulators at zero and distinguishes original FP32 inputs, rounded inputs with FP32 accumulation, and rounded inputs with hypothetical FP16 accumulation. Hand-calculated and independent Python struct per-step references cover four sequences; the staged UI test checks the prediction before reveal, four steps, final totals 2 / 1 / 0 and reset at each viewport/theme. These added tests are authored, not yet executed. The probe records a fresh attributed failure without pretending it passed; investigate the raw diagnostic. Runtime loading problems are not evidence of unsupported FP16. A successful storage/widen probe proves only that exact operation, not arbitrary half arithmetic or tensor-core support. If viable, add a scoped FP16 operation experiment and verified comparison after D review of the probe.
- No physical measurements, performance counters, simulator cycles or hardware timing claimed. Model wait slots/cache capacities are explicit teaching assumptions. Cache model is sequential, not a trace of concurrent GPU loads.
- AGENTS.md and pinned course design guide applied directly: prerequisite-first vocabulary, specific one-variable edits, simple text tables with no connectors, local step controls and direct case selection, no forced video or dropdown. External design/learning skill access unavailable in the connector-only authoring environment; no rendered UX review yet. Model GPT-6.2 variant/effort unknown.

## Bounded execution-only handoff

D should first source-review the exact draft head; A's P0 #139 takes priority. Use existing installed local dependencies and the accepted build, one isolated checkout; stop at first setup failure, no new installs/workflows/paid runners. Exact head is specified in the PR handoff. The following commands write no production files and use new external evidence directories:

```sh
set -eu
test "$(git rev-parse HEAD)" = "$EXPECTED_HEAD"
p=docs/curriculum-expansion/architecture-batch-4
sha256sum "$p"/*.mjs "$p"/README.md
for f in "$p"/*.mjs; do node --check "$f"; done
node --test "$p"/model.test.mjs
npm run build
E141_EVIDENCE="$E141_EVIDENCE" node --test "$p"/browser.test.mjs
E141_UI="$E141_UI" node --test "$p"/model-ui.test.mjs
```

Capture exact HEAD, Node/Python/Chromium versions, release manifest, command statuses and full stdout/stderr, raw runs.jsonl and exact generated sources, screenshots and geometry records. UI test mounts only the staged model component with test styles; not the final lesson page. Inspect actual screenshots, and record any source identity or execution discrepancy. Stop on unexpected functional error; preserve first failure. Separate probe status from the 12 required functional runs. A probe success requires exact output and identity; a probe error remains a failed capability row. Do not mark READY_FOR_REVIEW until E reconciles the raw evidence, addresses actual findings and rechecks exact-head CI. D alone independently reviews and merges. Staging merge is not deployed parity.

## Remaining parity dependencies (not this batch)

Warp-level cooperative matrix operations require mixed precision, matrix tiling and binding capability checks; matrix optimisation requires fair timing and resource/roofline interpretation; online softmax and attention require stable softmax and matrix products; KV caching follows attention and memory accounting; copy overlap requires streams/events and explicit buffer lifetimes; stable token routing follows accepted counts, scans and compaction, with cross-block prefix and stable ordering. Dedicated fair performance measurement uses hardware or attributable captured evidence, not browser wall time. See #43 owner parity decision and #138 cooperative integration. All subsequent batches need separate D release.
