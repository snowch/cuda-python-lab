# Choose a block width and reason about SM admission

Staged independent mastery lab, #131; pinned accepted main `b1534480f098462e03853e9d13cc57c7c124d317`.
Not deployed. Prerequisites: [vector add](https://snowch.github.io/cuda-python-lab/#lesson/vector-add), [divergence](https://snowch.github.io/cuda-python-lab/#lesson/divergence), accepted mastery-volume indexing. Place after indexing and before cooperative algorithms, subject to D's integration order.

**Goal:** choose a launch that covers an array, compare the actual output at two block widths, then calculate a hypothetical upper bound on simultaneously resident blocks and warps. The calculation does not predict speed.

## 1. Which launch covers 70 values?

A block groups threads from one kernel launch. A grid contains all its blocks. The GPU's streaming multiprocessor (SM) is hardware that can admit multiple blocks when it has resources; a block is not an SM. A block is assigned to one SM while resident, not split across SMs. A warp is a group of 32 thread lanes on the CUDA hardware model used here. Lanes beyond the array end must skip the read and write.

[The complete program](block-choice.py) supplies 70 signed int32 values, repeating -5 through 5, and an output initially filled with -9999 (a sentinel, or recognizable unwritten value). Each valid index should store three times its input minus two; no correct value equals the sentinel. For input -5 the answer is -17. For input 0 the answer is -2.

The launch uses ceiling division: round 70/32 upward to three blocks. Each block has 32 threads, so 96 logical threads are launched; 70 do useful work and 26 skip the body under the guard. No timing or physical placement follows from those counts.

**Predict and run:** select the worked 32-thread case, predict output index 0 and the number of extra threads. Run, inspect Console fields out, shape and dtype; expect -17 first, [70], int32 and no sentinel. Open the actual launch observation: grid [3,1,1], block [32,1,1], 96 total logical threads. These are the expected observations to verify, not measured claims before execution.

**Compare:** change WIDTH from 32 to 64 without changing N or the guard. Predict the grid and extra threads, then Run. Two blocks launch 128 logical threads; 58 skip the body. Compare the full output and launch arguments, not simulator elapsed time. Both outputs should match the independent CPU reference. A larger width can increase extra lanes without changing numerical correctness.

**Safe counterexample:** restore WIDTH=32, set OMIT_LAST_BLOCK=True, predict the first missing index, then Run. The host deliberately launches two blocks, covering only indices 0–63. The final six entries (64–69) remain -9999; first mismatch expected 10 at 64. Restore False. This is a safe missing-write diagnostic, not an invalid memory access.

## 2. Can all blocks be resident at once?

A resident block occupies resources on an SM while admitted. Shared memory is on-chip storage allocated per block, visible to its threads; two resident blocks need two allocations. The following worksheet is a **hypothetical machine**, not the simulator or your GPU. The map kernel above does not request these shared bytes. Real hardware has other limits, including registers, allocation granularity and device-specific caps; they are excluded here.

| Hypothetical budget | Amount |
| --- | ---: |
| SMs | 2 |
| Lanes per warp | 32 |
| Threads per SM | 128 |
| Warps per SM | 4 |
| Block slots per SM | 4 |
| Shared bytes per SM | 1024 |

A block needs ceil(width/32) whole warp slots; a partially filled warp still consumes a warp slot. Divide each SM budget by the corresponding per-block demand, rounding down to whole blocks. If a block requests zero shared bytes, shared memory imposes no bound in this worksheet. The smallest applicable bound determines the maximum number of resident blocks per SM; ties name all limiting resources.

Worked example: 32 threads, one warp, 256 hypothetical shared bytes per block. The thread, warp, slot and shared bounds are each four, so at most four blocks per SM. Four resident warps / four warp slots = 100% **theoretical resident-warp fraction**, not achieved occupancy. For the three-block worked grid, at most three blocks can be resident across both SMs, not eight.

| Width | Shared bytes/block | Thread cap | Warp cap | Slot cap | Shared cap | Blocks/SM | Warps/SM |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 32 | 256 | 4 | 4 | 4 | 4 | 4 | 4 |
| 32 | 512 | 4 | 4 | 4 | 2 | 2 | 2 |
| 64 | 256 | 2 | 2 | 4 | 4 | 2 | 4 |
| 64 | 0 | 2 | 2 | 4 | none | 2 | 4 |
| 32 | 1025 | 4 | 4 | 4 | 0 | 0 | 0 |

For five blocks with the 32-thread/512-byte row, at most four blocks fit across two SMs. Under an explicitly equal-duration, non-overlapping toy grouping policy, at least ceil(5/4) = 2 groups are needed. This is not a scheduling trace or a time prediction; real blocks finish at different times and the next block may be admitted as resources free. A one-block grid cannot fill the machine. A request of 1025 bytes exceeds the hypothetical budget: no block fits. Do not try to launch an invalid kernel to demonstrate this model.

## 3. Independent challenge

Start from [the blank-kernel full program](challenge.py), not the reference. For N=129, choose 32 or 64 threads. Before running, calculate the covering grid, extra lanes and the hypothetical per-SM admission bounds for 512 bytes per block. Then fill the kernel with an index, a bounds guard and the required transform; the supplied host rounds the grid up and copies output back. Compare every value, shape and dtype against the CPU reference. Try the other width and explain why a different launch can produce the same array. Instructor-side deterministic held-out fixture uses 32 threads: the reference is never shown as the default learner source. This is reproducible client-side assessment, not secret tests.

Optional hints after an attempt: use cuda.grid(1) for the global index; make the guard compare it with n; calculate the requested transform from that index's input. For a first mismatch, check shape and dtype before values. An unwritten sentinel points to coverage or guard; a different non-sentinel value points to the transform or index.

Teach-back: Why is a block not an SM? Why does a partially filled warp occupy a slot? Why does a theoretical resident-warp fraction not tell you which SM a block used, the achieved occupancy or the faster launch? For the 64-thread/512-byte model, explain the tie between thread, warp and shared caps; for a 33-thread hypothetical block, explain why two warp slots are needed. These are model-only examples, not extra CUDA executions.

## Staged integration and evidence

Use [integration.json](integration.json) with the existing editor, local Run, Console, current per-case save/undo/recovery, export and notebook source. Render the compact model separately below the actual run comparison: accessible width, shared bytes and grid inputs with units, plain text cap table and result, no duplicate controls or diagrams. All model outputs are labelled hypothetical. Show the smallest cap and every tie, the finite-grid bound and impossible request explicitly. For narrow screens use a stacked labelled table; no connector geometry required. Do not expose solution source in the default held-out task. Record progress and assessment separately. At integration inspect the actual learner journey against Lesson 1 at 390/820 both themes, full 320/390/820/1440 responsive matrix, keyboard/touch, AT and current save/undo/offline/export. No staged rendered UI exists.

Concept first-use review: grid/block and guard before launch; SM, warp and lane before counts; shared allocation, resident block and budgets before division; resident-warp fraction and toy groups before comparison. AGENTS.md and course design guide consulted. Staged design review is direct, not a claim of external design skill use or rendered visual verification. Existing accepted course uses 32-thread launches (affine/divergence); 64 is a bounded legal CUDA width, actual compiler/runtime support for both widths in this program was verified by the attributed run below, not inferred from source. No physical GPU, measured occupancy, speed, native PTX or learner transfer claim. GPT-6.2 variant/effort unknown.

## Execution pack — existing dependencies only

Clean detached exact draft head, existing dependencies, new absolute external E131_EVIDENCE path. Record actual tested tree, app provenance, versions, commands and exit statuses. Execute:

    test "$(git rev-parse HEAD)" = "$EXPECTED_HEAD"
    P=docs/curriculum-expansion/m3-batch-3
    python -m py_compile "$P/block-choice.py" "$P/challenge.py"
    node --check "$P/cases.mjs"
    node --check "$P/budget.mjs"
    node --check "$P/browser.test.mjs"
    node "$P/oracle-check.mjs"
    npm run build
    E131_EVIDENCE="$E131_EVIDENCE" node --test "$P/browser.test.mjs"

The real editor adapter is derived from the accepted batch-2 driver: actual browser WASM, exact exported/persisted source, prior selected-case and unique run IDs, stored/visible status and stdout, actual launch report, shape/dtype/full values, expected safe negative. Four cases, 339 output values. Archive generated sources, generated Python syntax results, raw JSONL, stdout/stderr, release and SHA-256 manifest. Stop at first unexpected failure; preserve row, no fallback or mock. The blank challenge is not a reference case and is not executed by the pack. No new dependency install or workflow. Request one bounded execution-only handoff if the local checkout is unavailable. D independently reviews and merges after exact-head CI; stage merge is not deployment.

## Acceptance evidence — 2 December 2026

A's D-authorized isolated execution-only handoff ran the existing real Chromium
156 WASM editor on exact draft commit `0881f7ac894936529190af65f17b9a942ae51ccd` (tree
`ee9afe8e670e775013997c79abc53f84c9c51e91`), built release
`5759e00ef996f8cfbf0a24024342c4cb43565c29316f45da5f6e68201f25dbbe`.
Archive: [commands and versions](execution-handoff-131/commands.log),
[raw run records](execution-handoff-131/browser/runs.jsonl),
[release manifest](execution-handoff-131/release.json),
[SHA-256 inventory](execution-handoff-131/SHA256SUMS.txt),
[executor notes](execution-handoff-131/README.md).
Original evidence-only commit: `da3200c169b9cd2f012938996635c75398f476bc`.
All eight pack commands and generated-source syntax checks exited zero; the
process log combines stdout/stderr (no separate process stderr retained).
The build contained 17 existing lessons, not this staged chapter.

| Case | Grid × block (x axis) | Values | Result |
| --- | --- | ---: | --- |
| worked-32 | 3 × 32 | 70 | Reference match |
| compare-64 | 2 × 64 | 70 | Reference match |
| held-out-129 | 5 × 32 | 129 | Reference match |
| omit-final-block | 2 × 32 | 70 | Six expected unwritten sentinels |

E independently reconciled the four raw rows against the formula
`3*(i%11-5)-2` (indices 64–69 intentionally remain -9999 only in the negative
case), all 339 values, shape/int32, actual launch x dimensions and total threads,
four unique chained run IDs, selected-case identity, stored and displayed
Console and status, and the three recorded matching source-hash fields against
the archived source inventory. Reconstructed each archived Python program
exactly from the tested source with only the three fixture constants replaced.
This is reconciliation of A's recorded browser execution, not a second browser
execution by E. A's harness reports editor/export/persisted exact-source checks;
D independently prechecked the same evidence. See
[executor handoff](https://github.com/snowch/cuda-python-lab/pull/133#issuecomment-7332602197)
and [D precheck](https://github.com/snowch/cuda-python-lab/pull/133#issuecomment-7332724917).
The [tested-head ordinary CI](https://github.com/snowch/cuda-python-lab/actions/runs/46785492899)
passed. Final evidence-only head has its own CI and review gate.

Acceptance checklist: four genuine WASM outcomes (three reference, one safe
negative); 339/339 observed values; source/run/case/launch provenance; nine
hypothetical resource-model cases and six domain rejections; base and generated
Python syntax; independent blank-kernel challenge and model/assessment mapping.
No runnable source, harness, model or production file changed in this evidence
reconciliation. Still staged, not deployed. Actual independent learner
submission, rendered lesson journey, save/undo/recovery/offline/current export
on the integrated route, responsive touch/keyboard/AT, native GPU and measured
occupancy/performance remain separate integration or hardware gates.
