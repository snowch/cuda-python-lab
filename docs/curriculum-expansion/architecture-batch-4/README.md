# Architecture and AI foundations — staged batch 4 (#141)

Pinned accepted main: 2113a6af98a9361437a91136aa43f7fdf6b4e42a. D released scope in issue #141 comment 7339200239. This directory is staged, not deployed. The models are calculations, not a simulator or GPU timing data. The real programs use the existing course editor and WASM compiler/GPGPU-Sim; their 12 prescribed functional compositions have passed the exact-source execution handoff (see evidence below). No shared files modified.

## Integration manifest

| Chapter / proposed route | Prerequisites | Model | Actual program / trusted comparison |
|---|---|---|---|
| What runs while a warp waits? / warp-eligibility | vector-add, grid-stride, divergence | One issue slot, round-robin, 1–2 warps, stated dependency wait | Four signed integer terms, packed 1D input; full int32 output |
| Why do repeated loads sometimes miss? / cache-reuse | coalescing, gather | Named small LRU cache with direct mapped and fully associative cases | Two indexed reads, integer addition; full int32 output |
| What changes when inputs use fewer bits? / mixed-precision | precision, vector-add | Bounded binary16 rounding, ties to even; three-term FP32 versus hypothetical FP16 accumulation | Host-rounded versus original FP32 input, actual FP32 add; separate real FP16 probe |

Each module exports title, prerequisite, explanation, scenarios, fixtures, program(fixture), expected(fixture). chapters.mjs exports mountModel(root,lab), blankProgram(fixture), case registry. Use the current shell, not a second production site. Place local model steps and predictions close to the corresponding evidence, and keep the actual full editor, Run and Console together. For the held-out case supply blankProgram, keep reference and worked solution out of the learner-facing default editor and never accept a saved earlier run. Separate independent scoring from completion; apply the existing narrow supported source admission contract (no arbitrary unsafe edit execution). The teaching model may be explored independently of the actual program; never imply it traces arbitrary source or hardware. Show exact array mismatch index, expected/actual, shape/dtype and source/run identity. Preserve current save/undo, exports and offline integrity. Integrator must verify actual page/lesson-1 comparison, responsive keyboard/touch, both themes, 200% zoom, accessibility and learner work. No compatibility requirement for obsolete routes or schemas.

## Evidence and known limitations

- Four prescribed cases per chapter (12 total), all actually run through the existing browser WASM compiler/GPGPU-Sim on tested source 492730b5432fb4c70467798149747da6e1a45c2e. Nine reference matches and three safe counterexamples; all matched complete expected observed arrays, shape, dtype and exact submitted/result source hashes. Thirteen distinct run IDs include the separately failed FP16 probe. See [execution evidence](evidence/README.md). Blank sources remain starter placeholders, not proof of independent learner success.
- Five independent model tests passed, actual component UI test passed 320/390/820/1440 in both themes; the corrected acronym labels were additionally verified in sixteen focused real Chromium component journeys on source 9a50dfee0cb270bfa1cdd485de99199cbd9983f4, with exact module blob identities. Final production lesson integration and its UX/accessibility/state verification remain separate.
- The real mixed-precision fallback is pairwise FP32 addition using CPU pre-rounding, not multi-term device reduction. The actual FP16 probe stops at cuda.to_device, before a GPU launch: the tested runner's DTYPES allowlist excludes float16 (src/runner_host.py). Do not mistake host rounding or the conceptual three-accumulator model for FP16 device arithmetic or native capability. No further FP16 execution is claimed.
- No physical measurements, performance counters, simulator cycles or hardware timing claimed. Model wait slots/cache capacities are explicit teaching assumptions. Cache model is sequential, not a trace of concurrent GPU loads.
- AGENTS.md and pinned course design guide applied directly: prerequisite-first vocabulary, specific one-variable edits, simple text tables with no connectors, local step controls and direct case selection, no forced video or dropdown. External design/learning skill access unavailable in the connector-only authoring environment; rendered staged component reviewed by A, and corrected 320px light/dark labels inspected by E; final production page review remains pending. Model GPT-6.2 variant/effort unknown.

## Bounded execution-only handoff

The following is the completed execution-only procedure, retained for reproducibility. Do not repeat the functional runs simply for the label/documentation delta. Use existing installed local dependencies and the accepted build, one isolated checkout; stop at first setup failure, no new installs/workflows/paid runners. Exact head is specified in the PR handoff. The following commands write no production files and use new external evidence directories:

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

Capture exact HEAD, Node/Python/Chromium versions, release manifest, command statuses and full stdout/stderr, raw runs.jsonl and exact generated sources, screenshots and geometry records. UI test mounts only the staged model component with test styles; not the final lesson page. Inspect actual screenshots, and record any source identity or execution discrepancy. Stop on unexpected functional error; preserve first failure. Separate probe status from the 12 required functional runs. A probe success requires exact output and identity; a probe error remains a failed capability row. E reconciled the actual evidence and corrected the labels and capability wording; check current-head CI before merge. D alone independently reviews and merges. Staging merge is not deployed parity.

## Remaining parity dependencies (not this batch)

Warp-level cooperative matrix operations require mixed precision, matrix tiling and binding capability checks; matrix optimisation requires fair timing and resource/roofline interpretation; online softmax and attention require stable softmax and matrix products; KV caching follows attention and memory accounting; copy overlap requires streams/events and explicit buffer lifetimes; stable token routing follows accepted counts, scans and compaction, with cross-block prefix and stable ordering. Dedicated fair performance measurement uses hardware or attributable captured evidence, not browser wall time. See #43 owner parity decision and #138 cooperative integration. All subsequent batches need separate D release.
