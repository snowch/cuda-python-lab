# Independent kernel programming — mastery batch 1

**Staged source, not deployed lessons.** Issue #120, E-owned, pinned application main `314663526852e866e9c70062e9a734d3141f99af`. This directory contains four complete CUDA Python programs, a separate host reference and a genuine production-browser execution driver. No new runtime or toy executor. The programs use small signed int32 inputs (absolute values <= 100, dimensions at most 16 for the prescribed experiments). The sentinel -9999 is outside the range of the intended outputs. Empty input is outside these GPU exercises' domain; choose a nonempty input, or handle emptiness on the host before launching.

## Chapter 1 — Own a rectangular output cell

Prerequisites: [One thread, one element](https://snowch.github.io/cuda-python-lab/#lesson/vector-add), [Let each thread do more work](https://snowch.github.io/cuda-python-lab/#lesson/grid-stride), [Coalescing](https://snowch.github.io/cuda-python-lab/#lesson/coalescing). You will choose a two-dimensional launch that covers a non-square matrix, map x/y to column/row and explain why the final block must guard extra threads.

**Worked program:** open [rectangular.py](rectangular.py) as the full Python program. The input has 3 rows and 5 columns. A block contains 2 threads in x and 2 in y. The x coordinate changes the column; y changes the row. `cuda.grid(2)` returns the global x and y coordinates. The launch uses ceiling division (round up), so it creates 3 blocks in x and 2 in y. There are 24 logical threads and 15 output cells. A guard checks both dimensions before reading or writing.

| Selected thread (x,y) | Input cell (row,col) | Action |
|---|---|---|
| (2,1) | (1,2), value 8 | Write 8 + 10 + 2 = 20 |
| (5,1) | Outside column range | Skip |
| (1,3) | Outside row range | Skip |

Predict the output at row 2, column 4. Click Run with the worked program unchanged. In Console, find `out`, `shape` and `dtype`. The expected output is:

```text
out = [[1, 3, 5, 7, 9], [16, 18, 20, 22, 24], [31, 33, 35, 37, 39]]
shape = [3, 5]
dtype = int32
```

**Guided edit:** in main, change `blocks = ((cols + 1) // 2, (rows + 1) // 2)` to `blocks = (cols // 2, (rows + 1) // 2)`. Predict which cells retain -9999, then Run. Compare column 4 against the reference. The program is valid but does not launch an owner for column 4. Restore the ceiling expression.

**Independent challenge:** replace the body of kernel with your own implementation of the specified operation, and choose launch dimensions that work for any nonempty rectangular matrix within the exercise domain. Do not hard-code the worked dimensions or output. Use a tall matrix and a one-row matrix of your choosing before trying the instructor-held-out cases. Hint only after attempting: x bounds use columns, y bounds use rows. Explain why exchanging the two tests may be wrong even when it happens to work on a square matrix. Assessment uses the complete matrix, shape and dtype, not one cell. The held-out inputs are in the separate test harness, not the learner's default program.

## Chapter 2 — Design a test that exposes a missing write

Prerequisites: [Grid stride](https://snowch.github.io/cuda-python-lab/#lesson/grid-stride), [Histogram](https://snowch.github.io/cuda-python-lab/#lesson/histogram), [Vector-add debugging](https://snowch.github.io/cuda-python-lab/#lesson/vector-add). You will distinguish output equality from coverage and ownership, choose adversarial data and state which properties an experiment can establish.

**Worked program:** open [adversarial.py](adversarial.py). The first kernel doubles each input into its own output cell. The second kernel is a separate diagnostic: each logical visit atomically increments an int32 counter. Atomic addition prevents lost increments when two threads visit the same counter. It does **not** prove the first kernel executed the same visits. The expected value result and expected visit counts are separately defined.

```text
out = [6, -4, 0, 0, 0]
shape = [5]
dtype = int32
visits = [1, 1, 1, 1, 1]
visits_shape = [5]
visits_dtype = int32
```

**Guided edit 1:** change `blocks = (n + 1) // 2` to `blocks = 1` in main. Predict whether the values alone expose the missing writes. Run. Because the last three expected values are zero and the output starts at zero, the displayed array still matches. Now change only `out = cuda.to_device(np.zeros(n, dtype=np.int32))` to `out = cuda.to_device(np.full(n, -9999, dtype=np.int32))`. Predict and Run; the last three slots remain -9999. Restore the block expression and zero initialization.

**Guided edit 2:** change `stride = cuda.gridDim.x * cuda.blockDim.x` to `stride = cuda.blockDim.x` in count_visits. Predict the counts for input indices 0–4. Run; the counter should display [1, 1, 2, 2, 2]. This is deliberate overlap of **atomic counter increments**, not an execution of unsynchronized duplicate output writes. Restore the full stride.

**Independent challenge:** choose a small signed input which exposes the same under-launch without a sentinel, explain why zero input was a poor test, and implement a safe one-dimensional doubling kernel and a separate visit-count check from scratch. Use an unseen length and compare complete values and counts. For int32, require exact equality as well as shape and dtype. For a future floating-point operation, define absolute/relative tolerance from the operation and precision; do not silently use tolerance to hide missing writes. Hint: put nonzero values in the region without owners. Teach-back: can a correct output ever demonstrate race freedom? No; one observed result cannot establish all possible schedules.

## Chapter 3 — Combine partial results across blocks

Prerequisites: [Reduction](https://snowch.github.io/cuda-python-lab/#lesson/reduction), [Synchronization](https://snowch.github.io/cuda-python-lab/#lesson/sync-debug). You will construct a complete reduction from block-local sums, explain the launch boundary and verify a tail block.

**Worked program:** open [hierarchical-reduction.py](hierarchical-reduction.py). A partial is the sum of one block's input slice. Each block has four threads and a four-element shared array. A thread outside the input loads zero, the additive identity, and still reaches the barriers. `cuda.syncthreads()` waits for participating threads in that block; it does not synchronize other blocks. The first launch writes all partials. A subsequent launch in the same default stream consumes the finished partials; one thread sums them for this tiny example. This is a correctness baseline, not a fast reduction.

| Input slice | Shared initial values | Partial |
|---|---|---|
| 0–3 | [3,-2,5,1] | 7 |
| 4–6 | [-4,8,2,0] | 6 |

Predict both partials and total, then Run. Check `partials = [7, 6]`, `out = [13]`, shapes [2] and [1], and int32 dtype in Console.

**Guided edit:** in combine, replace `for j in range(count):` with `for j in range(1):`. Predict the total, then Run. The block partials remain correct but the final result is [7]. Restore the loop. Do not try to replace the separate launch with a grid-wide assumption about a block barrier.

**Independent challenge:** write the combining kernel without consulting the worked code. Then write a fresh block-local sum using the four-thread contract, and test a single value, a signed non-power-of-two length spanning three blocks, and a tail block. Keep the host reference as a plain sum, independent of the GPU's reduction tree. Hint: every lane must reach the same barrier sequence; out-of-range lanes contribute zero. Teach-back: why does one successful launch boundary enable the next kernel to read all partials? Explain the ordering, not timing.

## Chapter 4 — Keep selected values in order across blocks

Prerequisites: [Scan](https://snowch.github.io/cuda-python-lab/#lesson/scan), the previous chapter. You will derive a global prefix count from local counts and block totals, and use it to write stable, unique destinations. A flag of 1 keeps a value; 0 discards it. Stable compaction preserves the order of kept values, including duplicates.

**Worked program:** open [stable-compaction.py](stable-compaction.py). An inclusive prefix count includes the current flag. For each block, the local scan computes the number of kept values from the start of that block up to each item. The total for a block counts all its kept items. The second launch (`fixup`) sums earlier block totals and adds the current item's local count, writing the global count to `prefix`. The third launch (`scatter`) reads the completed prefix array. For a kept item, that global count minus one is its zero-based destination. Discarded items write no output. The scatter bounds check also skips poisoned or otherwise out-of-range positions; it does not establish uniqueness. The output buffer has capacity n; unfilled slots retain -9999. The final prefix count tells you the logical output length.

| Index | 0 | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Value | 9 | -3 | 9 | 6 | 2 | 7 | -4 |
| Flag | 1 | 0 | 1 | 0 | 1 | 1 | 0 |
| Local inclusive count | 1 | 1 | 2 | 2 | 1 | 2 | 2 |
| Global inclusive count | 1 | 1 | 2 | 2 | 3 | 4 | 4 |
| Kept destination | 0 | — | 1 | — | 2 | 3 | — |

Predict the destination of input index 5. Run and inspect `local`, `totals = [2, 2]`, `prefix = [1, 1, 2, 2, 3, 4, 4]` and `out = [9, 9, 2, 7, -9999, -9999, -9999]`. All arrays are int32; local, prefix and output have shape [7], totals [2].

**Guided edit:** in fixup only, replace `if i < n:` immediately before `offset = 0` with `if i < n and block == 0:`. Predict and Run. Later blocks' prefix cells and kept destinations stay poisoned, although local counts and totals are correct. The third kernel skips the poisoned prefix values rather than indexing outside the output. Restore the guard. Do not execute the unsafe missing-offset variant that can cause multiple non-atomic writers to a destination; reason about it on paper instead.

**Independent challenge:** implement fixup and scatter from scratch using the supplied local_scan contract. Test a case with an entirely discarded middle block, a partial final block, duplicate kept values and an all-discarded input. The independent reference filters values by flags in original order and computes global prefix counts by straightforward sums, not the GPU algorithm. Then explain why two kept items cannot share a global destination. Hint: a kept flag increases the prefix count by exactly one. Compare the full capacity buffer including sentinel tail, not just the non-sentinel values. Do not infer performance from this functional example.

## How to execute this staged batch

The staging directory is not loaded by the production site. In a built checkout the driver opens the actual existing Lesson 1 editor, supplies each complete program, clicks the actual Run control and compares actual Console fields with independent JS references. Lesson 1's starter feedback is unrelated to this experiment; the driver uses execution status and raw output, not the starter badge. No custom simulator or new site is introduced. Before each launch the driver downloads the actual current editor source and requires byte-for-byte equality with the generated program. It records the previous durable run ID, then waits for a new nonempty run ID with the exact submitted source and the pinned Lesson 1 fixture (`one`, index 0). The stored status/output must match the displayed Console; each run ID must be unique within this batch. The driver stores every supplied source, three matching source SHA-256 values, previous/new run IDs, actual case ID, stdout/status and oracle in an external evidence directory. It aborts on unexpected discrepancy, preserves the first failed row (including the visible failure and explicitly attributed or unattributed last stored result, if accessible), and does not silently accept partial coverage. A failed run without a saved result can reach the bounded 50-second wait; its visible message is retained without counting an old result as current.

Existing supported API source references at the pinned application: `src/kernels/coalescing.py` (2D grid), `grid-stride.py` (range/stride), `histogram.py` (atomic add), `reduction.py` (shared reduction), `scan.py` (int32 shared scan), `tests/runner.test.mjs` (actual edited/multi-launch Python). Novel compositions and host metadata reporting still require execution.

From an isolated clean checkout of the exact E PR head, with the repository's existing Node/Chromium dependencies and vendored assets available:

```sh
set -eu
test "$(git rev-parse HEAD)" = "$EXPECTED_HEAD"
cd docs/curriculum-expansion/m3-batch-1
sha256sum *.py *.mjs README.md integration.json
python3 -m py_compile rectangular.py adversarial.py hierarchical-reduction.py stable-compaction.py
node --check cases.mjs
node --check browser.test.mjs
node oracle-check.mjs
cd ../../..
npm run build
# E120_EVIDENCE must not exist; choose a writable external absolute path.
E120_EVIDENCE="$E120_EVIDENCE" node --test docs/curriculum-expansion/m3-batch-1/browser.test.mjs
```

Capture command statuses, full stdout/stderr, Node/Python/Chromium versions, exact HEAD, release identity, and the evidence directory. No package installs or build infrastructure changes if dependencies are missing: stop at the first blocker. This is one bounded 17-case run, not a repeated full historical suite. Do not claim native hardware. The browser driver uses a single viewport to exercise the existing editor, not the final new lesson UI.

## Acceptance and integration

- Four full programs and per-chapter actions, independent reference, 17 deterministic worked/held-out/counterexample cases, exact array and shape/dtype checks: source authored; [local CPU reference and syntax preflight passed](preflight.md), all 17 prescribed cases passed actual functional WASM across two exact execution heads (13 unchanged programs/cases and four corrected compaction cases); see the final reconciliation below. The safe negative variants match their explicitly predicted incorrect results, not the correct algorithm oracle.
- Empty input policy and flag domain guard: source authored; no invalid GPU kernel execution.
- Current learner UI, route, save/undo/offline and exports: no production changes. Integrator must validate these on the eventual rendered new lessons using the existing shell, at 320/390/820/1440, both themes, keyboard/touch and 200% zoom.
- Compact visual designs in the worked tables; no connector drawings or interactive UI shipped in staging. Prefer current direct-selection model components on integration, or plain tables where no meaningful interaction exists. No claim of rendered screenshot or accessibility validation.
- New exercises' current program and source hashes must bind to the current run; hidden held-out fixtures and trusted reference cannot be modified by learner code. Compare only after successful actual execution. Display first mismatch index, expected and actual, not only pass/fail. Distinguish a completed run, reference result and learner completion. No automatic completion.
- For eventual production integration, see [integration.json](integration.json). Preserve present-day learning behavior, not obsolete compatibility paths. Independent D review required; no self-merge.

### Historical evidence limits (initial draft; superseded by final execution reconciliation)

Authoring environment has no mounted checkout or gh executable. `git ls-remote https://github.com/snowch/cuda-python-lab.git refs/heads/main` failed (exit 128, could not resolve host github.com). GitHub connector returned exact pinned source and supports isolated commits, but cannot execute shipped browser WASM. Exact fetched sources were locally verified by Git blob; all 17 CPU reference checks, source generation and Python syntax checks passed (see preflight.md). No actual simulator, native CPU compilation, screenshot, real-device, learner or hardware validation claimed. The 17 cases exercise the authored reference and safe negative variants, not actual independent learner submissions. The relevant design and instructional-design skills could not be fetched through the local network; used AGENTS.md and the pinned shared design guide directly. Model GPT-6.2; selected variant/effort unknown. Ask D to coordinate a single execution-only handoff on the exact draft head, then E reconciles evidence before READY_FOR_REVIEW.

### 1 December 2026 — execution identity preflight correction

D's [draft preflight finding](https://github.com/snowch/cuda-python-lab/pull/121#issuecomment-7297248516) identified a missing fresh-run assertion, particularly important for the masked case. This is a source-level gap, not a reproduced false pass. The revised driver follows the pinned application's `src/browser-runner.mjs`, `src/app.mjs`, `src/learner-work.mjs` and `src/course.mjs` result/save contract, cross-checked against the #118 browser test. The four programs, fixture generator, reference and 17-case limit are unchanged. The exact revised driver (Git blob `3cb313c1d99cd7fe6422bbf7ce86b468b1268aca`, SHA-256 `a62724e2718705953690a6ba9666ad48add7c73626890d5f34ef95bcf7368148`) was manually materialized in a private temporary directory; `git hash-object` matched, Node 22.16.0 `--check` passed. A Node `vm` check extracted the exact `currentResult`/`readResult` functions from that file and supplied eight synthetic storage states: missing record, prior ID with identical output, prior source with identical output, wrong case, absent ID, empty ID, fresh exact successful record, fresh exact error record. All eight expected accept/reject decisions and retrieval checks passed. A fresh error is attributable but still fails the required successful-run status assertion. This was a predicate-only test, not a browser/IndexedDB/simulator run. Existing CPU reference and Python syntax evidence remains attributable to the unchanged source blobs. The corrected exact-head handoff supersedes the initial request; no run of the original driver is authorized. No new checkout/network attempt, browser execution or native test claimed.


### 1 December 2026 — initial execution and compaction correction (historical handoff)

A's [execution-only evidence](https://github.com/snowch/cuda-python-lab/pull/121#issuecomment-7299281120) tested exact head `58880fdc8e5641fe26c882c58c0387e71286be94`; [immutable raw archive](https://github.com/snowch/cuda-python-lab/tree/37ceab38109d3e14f2cca1d2e42f1692ac98859a/docs/curriculum-expansion/m3-batch-1/execution-handoff-120). Python/Node syntax, CPU oracle and build passed. Actual browser: rectangular 4/4, adversarial 5/5, hierarchical reduction 4/4; stable compaction worked case failed, remaining three unattempted. E fetched the raw JSONL, independently calculated and compared all 109 output/counter/partial integers, shapes and dtypes for the 13 successful cases; all match. All 14 attempted rows have distinct run IDs, exact source hash attribution and matching visible/stored status/output. The masked case is not proof of coverage. The original three programs, case generator and independent reference are byte-identical to the tested head.

Actual failure: `fixup[blocks, 4](values, flags, local, totals, prefix, out, n)`, run `ebb724bc-624f-45bc-a87a-d026ac1bb61e`, source SHA-256 `e68f93249447a11cd6dfcbd564550d509612baa36de9ad77b4b4d09eb4c5fb7e`, returned “GPGPU-Sim could not launch this kernel.” No output was accepted. Pinned `src/gpgpu-device.mjs` expands each one-dimensional array to seven ABI slots (six arrays + scalar = 43), and the error is the nonzero return from `_launch_kernel`, after PTX loading. The exact underlying cause is not established. Candidate correction: split global prefix fixup (three arrays + scalar = 22 slots) from scatter (four arrays + scalar = 29 slots). This also makes the separate launch dependency explicit and preserves all four original expected outcomes. The deliberate skipped-fixup case remains safe: scatter rejects a negative poisoned or out-of-range prefix before writing. For valid prefixes, kept items have distinct destinations. The guard is not a general race detector. No production simulator change.

After independent D preflight, request **one focused four-case execution** on the corrected exact PR head in the existing isolated authenticated checkout. Follow the earlier README commands unchanged through build, then use:
```sh
E120_LAB=stable-compaction E120_EVIDENCE="$E120_EVIDENCE" node --test docs/curriculum-expansion/m3-batch-1/browser.test.mjs
```
The selector accepts only this lab or unset (full 17-case default); it asserts exactly four selected cases, retains all source/run/Console/shape/dtype assertions, and stops on first discrepancy. Preserve full generated sources, raw JSONL, command logs/statuses, versions, exact head and manifest; no rerun of the 13 unchanged programs, no production edits, no installs or native workload. D must release this new run; if a launch fails, retain the first actual error and stop. The candidate is **not yet demonstrated on WASM**, and the staged chapters are not deployed. Prior local preflight section is historical, superseded by this execution record. Native PTX, integration/rendered UI and learner/hardware validation remain unverified.

Local correction preflight: the updated stable-compaction.py was manually materialized, exact Git blob `5ed3ea2e1ec23ce994531bd603c768615be07635` matched and SHA-256 `87fc265b7fa6c5100a3228cc1286d08afc3b7d6f139c1fb804cc228482db5724` recorded. Python 3.13.5 py_compile passed for this base; four fixture variants (including the unique skipped-fixup edit anchor) compiled successfully. Independent host prefix arithmetic checked all four expected capacity buffers and uniqueness of valid written destinations, including poison guard, 4/4. These checks neither execute the GPU functions nor compile PTX. Focused harness change is source-checked; actual browser validation and its Node syntax check remain part of the focused handoff. Model GPT-6.2, variant/effort unknown.


### 1 December 2026 — final staged acceptance evidence

A's [focused execution handoff](https://github.com/snowch/cuda-python-lab/pull/121#issuecomment-7300303569), authorized by [D](https://github.com/snowch/cuda-python-lab/pull/121#issuecomment-7299618782), tested exact head `c1ad5290969dab5b9bff61a0e57c3e65a19b807c` in an isolated detached checkout. [Immutable corrected raw archive](https://github.com/snowch/cuda-python-lab/tree/184e5743306acba7e3c5895944e76d5e1768ddb8/docs/curriculum-expansion/m3-batch-1/execution-handoff-120-corrected). Environment: Debian 13 x86_64, Node 24.22.3, npm 11.19.1, Python 3.12.14, Chromium 156.0.8078.79. Python compile, both Node syntax checks, 17 host oracle cases, build, focused browser and record verification all exited 0. Browser test ran exactly four cases; no repeat of the earlier 13 successes.

| Chapter | Actual case coverage | Tested head |
|---|---:|---|
| Rectangular coverage | 4/4 | 58880fdc8e5641fe26c882c58c0387e71286be94 |
| Adversarial correctness | 5/5 | 58880fdc8e5641fe26c882c58c0387e71286be94 |
| Hierarchical reduction | 4/4 | 58880fdc8e5641fe26c882c58c0387e71286be94 |
| Stable compaction (corrected) | 4/4 | c1ad5290969dab5b9bff61a0e57c3e65a19b807c |

E fetched the corrected raw JSONL, archived source files, manifest, environment, command exit records and browser output. Independently recomputed the local prefixes, block totals, global prefixes and filtered capacity buffer from flags and input: 93/93 integers and 16/16 array shapes/dtypes matched the intended result. For each case the archived generated program exactly matches the corrected base program with the prescribed fixture and edit; manifest entries match the three recorded source hashes. The displayed and durable stdout/status match, parsed Console fields match recorded arrays, case is one, and each new run ID differs from the previous and all other attempted IDs. These are independent raw-record/source checks, not a second GPU execution or a fresh verification of every archive digest.

| Corrected case | Local block totals | Global prefix | Capacity output (P = -9999) |
|---|---|---|---|
| Worked | [2,2] | [1,1,2,2,3,4,4] | [9,9,2,7,P,P,P] |
| Skip later blocks (safe negative) | [2,2] | [1,1,2,2,P,P,P] | [9,9,P,P,P,P,P] |
| Held-out empty middle block | [3,0,1] | [1,1,2,3,3,3,3,3,4] | [4,5,5,2,P,P,P,P,P] |
| Held-out all discarded | [0,0] | [0,0,0,0,0] | [P,P,P,P,P] |

The corrected execution removes the observed launch failure for all four prescribed cases. It does not establish the original launch failure's root cause. The skipped-fixup result intentionally differs from the correct oracle. Across both archives: 17 expected outcomes accepted, 202 numerical values independently checked by E (109 previously, 93 now), and 18 distinct attempted IDs including the preserved failed run. Three unchanged Python programs, cases.mjs, oracle-check.mjs and integration.json have identical Git blob identities at both tested heads; the earlier 13 results remain attributable. No single 17-case execution on the corrected head is claimed. The final documentation-only reconciliation does not change executable source.

[Earlier exact-head CI](https://github.com/snowch/cuda-python-lab/actions/runs/46552131517) and [corrected execution-head CI](https://github.com/snowch/cuda-python-lab/actions/runs/46566730430) succeeded. Final documentation head requires its own CI and independent D review. The authored programs and safe negative/held-out reference cases are verified for functional WASM on the pinned app; independent learner solutions, native CPU PTX compilation and physical GPU behavior have not been verified. Staged source is not a deployed course page. Integration remains separately coordinated via integration.json: real lesson routes, independent submission evaluation, feedback, complete rendered learner journey, screenshots, keyboard/touch/zoom, save/undo, offline and notebook export must be validated at that stage. No new UI, native hardware, learner study, performance or production integration claim. Model GPT-6.2; variant/effort unknown.
