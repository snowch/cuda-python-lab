# Advanced performance engineering — batch 7 (#155)
**Staged only, not deployed.** Pinned D-accepted main `6752190135fdb2f0986ad223361f7161dd88de8e` (PR154; 37 published lessons). Owner decision 3 Dec and D release #155. Model variant/effort unknown; GPT-6.2. No shared source, package, build, CI, native runner, or production routes modified.

## Integration manifest (separate D-coordinated A PR only)
| Proposed slug | Prerequisites (existing unless noted) | Staged source | Objective / transfer | Capability at this head |
|---|---|---|---|---|
| mastery-instruction-dependencies | mastery-warp-eligibility, mastery-registers | instructions.mjs | equal-work DAG, resource contention, operand readiness, terminal tick; unseen two-resource DAG | calculated + scalar fixture pending actual WASM |
| mastery-atomic-ordering | histogram, mastery-warp-eligibility | atomic-ordering.mjs | defined release/acquire vs relaxed outcome, scope mismatch; unseen same-block ordering | calculated-only |
| mastery-buffer-lifetimes | mastery-streams, transfers | lifetimes.mjs | half-open lifetime/alias/peak, cross-stream missing free dependency; new three-stream repair | calculated + sequential reuse scalar fixture pending actual WASM |
| mastery-graph-replay | mastery-streams, mastery-benchmark, **mastery-buffer-lifetimes** | graphs.mjs | graph vs individual submission costs, strict break-even, invalid dependency; unseen fork/join | calculated-only |

Install in the order above after existing prerequisites. Reuse current mastery workbench, saved progress, actual runner, offline build and export architecture. `chapters.mjs` exports `routes`, `chapters`, `mountModel(root,lab)`, `capability`, `cases`, `expected(f)`, `program(f)`, `blankProgram(f)`, `executionExpected(f)`. Integrator should mount the calculated model adjacent to prediction and task; no staged preview deployed as a second site. Functional-pending chapters must not get a production Run control until exact-source WASM acceptance, D review, and production bounded admission; keep imports, signature, host and launches exact, admit only the authored safe bodies/blank, no free-form arbitrary kernel promise. Blank held-out body leaves host unchanged and must be rejected by correctness comparison. Keep worked, guided negative, held-out blank and explicit reference separate. Do not show the held-out solution before assessment. Both calculated-only chapters have no fake editor, Run, Console or native execution credit. Maintain current intended save/undo/recovery/offline/export, focus and manual completion in integration. Test navigation, source/result identity, stale result labels, admission, source export, offline and deployment separately; no legacy compatibility obligation.

## Prerequisite and overlap reconciliation
Read #120, #155, #88, owner #43 syllabus/order, AGENTS.md, design guide, pathways/roadmap, prior production warp/cache/register/streams/benchmark/roofline/fusion content and previous batch adapter. The existing warp chapter models different numbers of warps, one load/add per warp; it already teaches chain vs tree arithmetic. Registers already compares chain/pair expression and live values. Here the **new** goal is an equal-four-addition issue DAG, per-resource/total limits, tie handling and completion convention, with a distinct unseen two-resource schedule; the scalar sum is only a correctness anchor, not new GPU scheduling evidence. Cache/roofline/fusion already teach source traffic and useful bytes; no duplicate cache or roofline model. Streams already uses separate buffers and calculated event wait; lifetime adds explicit last alias consumer, same-tick deallocation, peak live versus reserved, and a sequential **same output allocation** example (not asynchronous pool behavior). Benchmark teaches measured boundary discipline; graph model counts host submissions under declared hypothetical costs only. Atomic publication is distinct from histogram atomic updates. No native graph/allocator or cross-block spin. No #152 probes.

## Learning / safety and sources
Prerequisites and first-use vocabulary precede cases, each case has a prediction, one local Previous/Next/reset sequence, textual trace and native button selection; allocation inspection reveals alias/edge details directly. All held-out answers are checked before rows are exposed. Wrong answer retains a local hint and no solution rows. Reset clears selection and prediction; final teach-back is separate. No connector arrows (the table lists relations explicitly), no invented physical measurements. Actual screenshot inspection, real AT, learner trials and production Lesson 1 comparison are still pending. External instructional-design skills not independently fetched; applied the repository's design guide and first-use checklist directly. The staged UI is not the production shell.

Authoritative references: [CUDA Programming Guide 13.2.0 §5.7](https://docs.nvidia.com/cuda/archive/13.2.0/cuda-programming-guide/05-appendices/cuda-cpp-memory-model.html) for CUDA scope and release/acquire semantics; [CUDA C++ Guide 12.8.1 §11](https://docs.nvidia.com/cuda/archive/12.8.1/cuda-c-programming-guide/index.html#stream-ordered-memory-allocator) for stream-ordered allocation/free and capability query; [§3.2.8.7](https://docs.nvidia.com/cuda/archive/12.8.1/cuda-c-programming-guide/index.html#cuda-graphs) for graph definition/instantiation/capture/update. The atomic model deliberately makes both locations atomic and reads the flag once; the cited example uses a different, spinning litmus. Do not execute the mismatched-scope or premature free case. Scope is same device and memory domain. Native graph update is restricted by version/node compatibility; check results and rebuild on failure. No graph capture of arbitrary synchronous operations is assumed. Optional native code omitted rather than introducing unverified binding or device instructions.

## Evidence and bounded execution
[model-evidence.json](model-evidence.json) records actual **14/14 independent checks in connector V8**, fetched source blob IDs, raw calculated rows and full scalar expected values. This executes model/oracle source bodies after removing export tokens, not actual Node ESM/Chromium/GPU. A transformed syntax-only probe of the four harness/adapter files is not execution; an earlier probe failed on import.meta in a non-module evaluator. Source files have distinct per-chapter commits. Browser functional fixtures are 8 exact sources: worked, safe wrong, held-out reference and blank for each scalar lab. Full outputs, dtype, shape and unique run IDs/launches must match; one failed execution stops the bounded run with raw evidence, no speculative retries. Model tests and UI harness are authored, not run in Node or Chromium here. No native reference executable or GPU claims. No saved/undo/offline/export checks claimed for this isolated stage.

A execution-only handoff (D coordination; use existing provisioned repo/toolchain, no package or shared edits; fresh evidence directory):
```sh
git fetch origin main feat/155-advanced-performance-e
# Use PR head SHA given in handoff, not a moving branch.
git worktree add --detach /tmp/cuda-e155-exec <EXACT_HEAD>
cd /tmp/cuda-e155-exec
test "$(git rev-parse HEAD)" = "<EXACT_HEAD>"
git diff --name-only 6752190135fdb2f0986ad223361f7161dd88de8e HEAD
# Verify every changed path starts docs/curriculum-expansion/advanced-performance-batch-7/.
# Use existing provisioned dependencies; npm ci only if necessary and available.
D=docs/curriculum-expansion/advanced-performance-batch-7
OUT=/tmp/cuda-e155-evidence
mkdir "$OUT"
git rev-parse HEAD > "$OUT/head.txt"
node --version > "$OUT/node-version.txt"
node --test "$D/model.test.mjs" > "$OUT/model.log" 2>&1
npm run build > "$OUT/build.log" 2>&1
# Existing Chromium path if appropriate for A's environment.
E155_EVIDENCE="$OUT/wasm" node --test "$D/browser.test.mjs" > "$OUT/wasm.log" 2>&1
E155_UI="$OUT/ui" node --test "$D/model-ui.test.mjs" > "$OUT/ui.log" 2>&1
```
Record each exit code, actual browser/backend versions, source/output/launch records, raw emitted PTX if present, screenshot index, geometry and actual screenshot inspection (both themes; 320/390/820/1440). Compare the mounted staged views with actual Lesson 1 at 390 and 820 in both themes with the same built assets; use separate contexts; capture named screenshots and report focus/scroll, progression, touch and compactness. Confirm unchanged runtime/build assets against pinned accepted main, including WASM/compiler hashes (not just route count). Do not run a second full CI suite locally; required exact-head GitHub CI is separate. Return immutable evidence-only commit/links or attach evidence to PR (no E branch edits by A). D independently reviews, E reconciles and posts READY_FOR_REVIEW only when required stage evidence and exact-head CI are green. No production integration before D release.
