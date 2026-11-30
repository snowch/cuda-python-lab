# WASM CUDA debugger feasibility — #106 (workstream C)

Status: **bounded explicit diagnostics demonstrated; feasibility report for independent review**. Live stepping remains unverified and unsupported on the shipped ABI. Pinned course main `77a98f3d64164af784c9c54728359c713b522016` (accepted #87 evidence retention). #87 is closed; no timing backend changes. #106 recommends Astra Extra High; actual GPT-6.2, selected variant/effort unknown. Scope is exclusively this directory. No build or CI infrastructure changes.

## Provenance and actual supported boundary

- [Vendor README](https://github.com/snowch/cuda-python-lab/blob/77a98f3d64164af784c9c54728359c713b522016/vendor/README.md) and [build checks](https://github.com/snowch/cuda-python-lab/blob/77a98f3d64164af784c9c54728359c713b522016/scripts/build.mjs#L35-L67) still use the same hashes as #59. Raw JS SHA256 fdc787d13622f972f89a93ede2835d5ddba4db1992d3f7df360fe3735ad4ee7d; raw WASM SHA256 59fa21ccd1a1f3b4e82e51a7436c925aad72e1b8f415eabee81fbac231708919.
- Accepted [#59 binary/export inspection and functional execution](../browser-performance/README.md) actually inspected these bytes. The device ABI is load_module, allocate_buffer, upload_buffer, download_buffer, launch_kernel plus allocation helpers and WASM runtime internals. No PC/register/focus/pause/resume/breakpoint export. This was prior measured evidence; the #106 execution handoff below independently rechecked the pinned asset hashes and enumerated the same device exports before four actual functional launches.
- Candidate source `snowch/cuda-sim-wasm@49e8f59dbfbf6fe35635fcfa6379d2a13b67da7f` [run-module.cc](https://github.com/snowch/cuda-sim-wasm/blob/49e8f59dbfbf6fe35635fcfa6379d2a13b67da7f/workbench/run-module.cc#L20-L62), blob be17685d181217294c8a4f05b96802305b777eb2, was read directly this run. Explicit functional launch and synchronous execution to finish. Candidate pins Accel-Sim 7ba54ded60c4ba0083410c37d22d719166acd6dc and GPGPU-Sim distribution 4195dd4f229cbf03f4f38c49139ae94d01d23f03; see #59 for strength of provenance (not a byte-identical rebuild). The following upstream references were read at this distribution SHA, not a newer upstream checkout. No changes to external repositories.
- Course [gpgpu-device.mjs](https://github.com/snowch/cuda-python-lab/blob/77a98f3d64164af784c9c54728359c713b522016/src/gpgpu-device.mjs#L154-L191) calls synchronous launch_kernel, returns PTX and launch records only. [run-worker.mjs](https://github.com/snowch/cuda-python-lab/blob/77a98f3d64164af784c9c54728359c713b522016/src/run-worker.mjs#L24-L43) disposes device after each run. [code-runner.mjs](https://github.com/snowch/cuda-python-lab/blob/77a98f3d64164af784c9c54728359c713b522016/src/code-runner.mjs#L39-L94) terminates worker on cancellation/deadline (90 s default), not a preserved debugger suspension. [wasm-compiler.mjs](https://github.com/snowch/cuda-python-lab/blob/77a98f3d64164af784c9c54728359c713b522016/src/wasm-compiler.mjs#L71-L88) returns PTX and entry only; [wasm-numba.py](https://github.com/snowch/cuda-python-lab/blob/77a98f3d64164af784c9c54728359c713b522016/src/wasm-numba.py#L110-L145) lowers via Numba compile_cuda to LLVM IR, not native MLIR. No verified Python variable/line-to-PC table.

## Actual pinned source: where an instrumentation adapter could go

| Facility | Source evidence | Implication / boundary |
|---|---|---|
| Functional dispatch | [cuda-sim.cc 2487–2547](https://github.com/accel-sim/gpgpu-sim_distribution/blob/4195dd4f229cbf03f4f38c49139ae94d01d23f03/src/cuda-sim/cuda-sim.cc#L2487-L2547) | One CTA at a time; stack-local functionalCoreSim, synchronous execute. Not hardware placement or concurrent CTA schedule. |
| Warp progression | [cuda-sim.cc 2667–2749](https://github.com/accel-sim/gpgpu-sim_distribution/blob/4195dd4f229cbf03f4f38c49139ae94d01d23f03/src/cuda-sim/cuda-sim.cc#L2667-L2749) | executeWarp fetches and executes whole warp, handles atomics, barriers and SIMT stack. Step at a consistent warp boundary, not arbitrary lane reordering. Checkpoint branches write files, change execution and mark threads done; not a ready interactive pause/resume ABI. |
| PC and predicate | [cuda-sim.cc 1793–1839](https://github.com/accel-sim/gpgpu-sim_distribution/blob/4195dd4f229cbf03f4f38c49139ae94d01d23f03/src/cuda-sim/cuda-sim.cc#L1793-L1839), [ptx_sim.h 380–401](https://github.com/accel-sim/gpgpu-sim_distribution/blob/4195dd4f229cbf03f4f38c49139ae94d01d23f03/src/cuda-sim/ptx_sim.h#L380-L401) | ptx_exec_inst calls next_instr (increments instruction count), checks PC equals warp inst.pc, finds ptx_instruction, sets next PC, evaluates predicate. Observe before/after actual execution and distinguish predicated-off. Do not call next_instr just to inspect. |
| Thread focus | [ptx_sim.h 308–342](https://github.com/accel-sim/gpgpu-sim_distribution/blob/4195dd4f229cbf03f4f38c49139ae94d01d23f03/src/cuda-sim/ptx_sim.h#L308-L342) | get_ctaid/get_tid provide logical coordinates; register API exists in C++ not exported. |
| Register reads | [instructions.cc 232–260](https://github.com/accel-sim/gpgpu-sim_distribution/blob/4195dd4f229cbf03f4f38c49139ae94d01d23f03/src/cuda-sim/instructions.cc#L232-L260) | get_reg **mutates undefined registers** by creating a zero value and can update debug bookkeeping. Do not use it for non-invasive arbitrary inspection. Add a const lookup in existing register map and mark absent/unavailable explicitly. Verify snapshot does not change output or executed instructions. |
| Memory | [ptx_sim.h 430](https://github.com/accel-sim/gpgpu-sim_distribution/blob/4195dd4f229cbf03f4f38c49139ae94d01d23f03/src/cuda-sim/ptx_sim.h#L430), [instructions.cc](https://github.com/accel-sim/gpgpu-sim_distribution/blob/4195dd4f229cbf03f4f38c49139ae94d01d23f03/src/cuda-sim/instructions.cc) | Internal memory-space access exists; allocation-range, address-space, size and initializedness tracking needed for a checker. Memory export alone is not a safe device inspector. |
| Source mapping | [ptx_ir.h 962–963](https://github.com/accel-sim/gpgpu-sim_distribution/blob/4195dd4f229cbf03f4f38c49139ae94d01d23f03/src/cuda-sim/ptx_ir.h#L962-L963), [ptx_parser.cc 270–273](https://github.com/accel-sim/gpgpu-sim_distribution/blob/4195dd4f229cbf03f4f38c49139ae94d01d23f03/src/cuda-sim/ptx_parser.cc#L270-L273), [ptx.l 211–216](https://github.com/accel-sim/gpgpu-sim_distribution/blob/4195dd4f229cbf03f4f38c49139ae94d01d23f03/src/cuda-sim/ptx.l#L211-L216) | Parser attaches PTX filename/lexer line; lexer recognizes .file/.loc, but token recognition is not proof that Python source debug metadata survives lowering or that debugger can resolve Python locals. First verify actual emitted PTX, IR debug metadata, parser behavior and a known source map before offering Python-line breakpoints. |

## Stage 1 — explicit vector-add diagnostic experiment (executed)

[probe.mjs](probe.mjs) is direct PTX, no Python compiler or source injection, with two deliberately selected variants. Both run identical three-element unsigned 32-bit integer addition A=[1,2,3], B=[10,20,30]; output initialized to 0xffffffff (sentinel not a valid sum here). The diagnostic variant has seven explicit global stores per launched thread to a separate record buffer; plain variant leaves that buffer unchanged. Same inputs, geometry, guard and arithmetic. It is a **different kernel**, not transparent instrumentation of arbitrary learner code. Output and diagnostic records are independent readbacks. The readback ABI is host destination first, device source second, as in the pinned production wrapper and #59 probe. Host scratch is initialized to 0xa5 bytes (not any expected word) so an unchanged host buffer cannot falsely pass the sentinel-only plain diagnostic check. Guard false means no input loads or output store; sentinel values in diagnostic columns are explicit unavailable markers, not observed register values. The probe checks every word against an independently enumerated oracle and a loop-based oracle. Plain kernel still has diagnostic-only register initialization and guard flag computation, so this is an output-equivalence comparison, not instruction-equivalence or timing comparison.

Expected values (all subsequently matched by actual readbacks):

| grid × block | output | expected logical diagnostic rows [block,thread,i,guard,a,b,sum] |
|---|---|---|
| 2 × 2 | 11,22,33 | [0,0,0,1,1,10,11]; [0,1,1,1,2,20,22]; [1,0,2,1,3,30,33]; [1,1,3,0,unavailable,unavailable,unavailable] |
| 1 × 2 | 11,22,unwritten | [0,0,0,1,1,10,11]; [0,1,1,1,2,20,22] |

The insufficient launch is a safe missing-write case: no invalid global memory access or deliberately deadlocking kernel. A positive full launch with an extra guarded thread illustrates *prevention* of an out-of-bounds write; it does not show that simulator detects an actual illegal write. Plain variant trace must remain sentinel-filled. Never treat sentinel-filled output as a hardware sanitizer report.

### Execution evidence and measured result (2026-11-30)

D delegated one execution-only handoff to A. A executed a clean detached checkout at `98c5c95847740f5ce65746b86e29862d48d62abd`, probe Git blob `6b1de7332676eb7edf0ec30d34cb25d9f9c1970e`, Node v24.22.3 on Linux x64. The original [execution evidence commit](https://github.com/snowch/cuda-python-lab/commit/6441ded2fc554024151d929131ef10b60a2e4492) is a direct child of that exact tested head. Its 24 added files are retained unchanged in [execution-handoff-106/](execution-handoff-106/README.md), including all raw JSONL, stderr, status, commands, provenance and [SHA256SUMS](execution-handoff-106/SHA256SUMS). See [A's handoff](https://github.com/snowch/cuda-python-lab/pull/115#issuecomment-7291779755) and [D's independent evidence review](https://github.com/snowch/cuda-python-lab/pull/115#issuecomment-7292133612).

| Launch | Actual output | Actual diagnostic buffer | Words verified |
|---|---|---|---:|
| [2 × 2 plain](execution-handoff-106/2-plain.jsonl) | 11,22,33 | 28 sentinel words | 31 |
| [2 × 2 diagnostic](execution-handoff-106/2-diagnostic.jsonl) | 11,22,33 | Four rows exactly as specified above | 31 |
| [1 × 2 plain](execution-handoff-106/1-plain.jsonl) | 11,22,unwritten | 14 sentinel words | 17 |
| [1 × 2 diagnostic](execution-handoff-106/1-diagnostic.jsonl) | 11,22,unwritten | Two rows exactly as specified above | 17 |

All four process exit statuses and launch return codes were zero within the 45-second individual deadline, with empty redirected process stderr reported by A; simulator messages are inside the JSONL. All four logs include actual functional execution, not performance-mode execution (the config dump includes a default mode 0, but the runtime reports simulation mode 1 and functional kernel completion). All four report 614,531,072 bytes (586.0625 MiB) of WASM linear memory capacity, **not** RSS, native device allocation, or a browser peak. The logged raw asset hashes match the pinned values above; A hashed the actual decompressed bytes. No live PC/register/step/breakpoint export is listed. No timing counters, physical GPU behaviour or browser responsiveness were measured.

C retrieved all four raw JSONL files, independently generated output and record values from geometry, input arithmetic and guard, compared all 96 actual words (not the logged expected field), checked launch and completion fields, all four PTX text hashes and reported asset hashes, and recomputed seven evidence SHA-256 values (four JSONL, status, tested head and probe-blob files) against the manifest; all matched. D separately checked the raw words and runtime mode. C did not rerun the simulator or independently hash the binary assets. To verify the full retained manifest from a checkout, run `cd docs/research/wasm-debugger/execution-handoff-106 && sha256sum -c SHA256SUMS` with GNU coreutils.

### Reproduction (historical command, no rerun requested)

Local C shell initially had Node v22.16.0 but no gh, emcc, checkout or resolvable GitHub host; subsequent local syntax and CPU-oracle checks passed on the corrected probe blob, not WASM execution. That environment blocker was resolved by A's bounded execution-only handoff, not by changing the build or local environment. D retracted the original old-head reversed-ABI assertion after refetching the source; the hostDestination naming and poisoned scratch are preventive clarity and false-positive safeguards, not a demonstrated prior execution failure. The final fail-fast preflight retained all four launches and exit codes. The following is the original reproduction procedure, with `EXPECTED_HEAD=98c5c95847740f5ce65746b86e29862d48d62abd` for the tested revision; do not automatically repeat it.

```sh
set -eu
# Set EXPECTED_HEAD to the full tested SHA stated above.
: "${EXPECTED_HEAD:?set exact PR head SHA}"
test "$(git rev-parse HEAD)" = "$EXPECTED_HEAD"
git rev-parse HEAD
node --version
node --check docs/research/wasm-debugger/probe.mjs
node docs/research/wasm-debugger/probe.mjs --oracle-only
# Create a fresh directory outside the checkout; use absolute path.
# EVIDENCE must already name that directory.
: "${EVIDENCE:?set a fresh absolute external evidence directory}"
test -d "$EVIDENCE"
test -z "$(ls -A "$EVIDENCE")"
for blocks in 2 1; do
  for variant in plain diagnostic; do
    tag="$blocks-$variant"
    rc=0
    timeout -k 5s 45s node docs/research/wasm-debugger/probe.mjs "$blocks" "$variant" > "$EVIDENCE/$tag.jsonl" 2> "$EVIDENCE/$tag.stderr" || rc=$?
    printf '%s %s\n' "$tag" "$rc" >> "$EVIDENCE/status.txt"
    [ "$rc" -eq 0 ] || exit "$rc"
  done
done
sha256sum "$EVIDENCE"/*.jsonl "$EVIDENCE"/*.stderr "$EVIDENCE/status.txt"
```

The completed execution handoff is retained above. A new execution or simulator build requires a separately justified and authorized experiment; no repeat is needed for this report.

## Stage 2 — genuine stepping design (not implemented or measured)

A rebuilt **research-only functional adapter** is needed; don't modify the timing adapter or ship a new binary. First run-to-completion hook at actual instruction dispatch, with bounded selected-register snapshots and PC, for the fixed tiny PTX. Mark provenance 'simulator-observed' only for executed hooks. Record before and after, predicate skip, focus coordinates, instruction identity and completed output. This is an execution trace, not live stepping. For a real pause/resume prototype, retain CTA, warp stack, loop cursor, thread objects and pending state in an owned session instead of stack-local lifetime; yield at a complete warp boundary (never between lane effects), expose create/runUntil/stepWarp/inspect/destroy and a monotonic step budget. Alternatively prove a WASM continuation preserves state, with measured memory overhead. A breakpoint at a lane's PC pauses the entire simulated session at the safe boundary; selected lane affects inspection, not execution order. Single-step advances the next actual warp instruction with the focused lane when active, not a fabricated lane-only hardware schedule. Exact breakpoint before target dispatch and continued output must be demonstrated; a captured trace replay remains a trace replay. Worker termination is cancellation, not resumable pause. No indefinite loops/deadlocks; outer worker deadline and fresh-worker recovery.

Small versioned record design (proposed, not implemented): `schemaVersion:1, runId, ptxSha256, sourceKind:explicit-kernel|simulator-hook, launchId, sequence, block:[x,y,z], thread:[x,y,z], event:diagnostic-row|before|after|skip|completed|cancelled|truncated, pcHex:null|string, ptxLine:null|integer, instruction:null|string, values:{i,guard,a,b,sum}, unavailable:[field], status`. Explicit rows only use diagnostic-row; PC and instruction must be null. For hook events record selected registers with name, width, hex bit value or unavailable, and clear phase. Null mapping unless proven; no physical SM/warp placement. Maximum 256 events, 16 selected registers per event, 4 KiB inspected memory per request, 64 KiB serialized trace, explicit truncation and session termination. Budgets are proposed, not measured. Exact sequence ordering is hook order only, not native scheduling. CUDA-GDB-like logical focus uses block/thread tuple, selected lane, PTX listing and selected values; no claim of command compatibility with CUDA-GDB or native register names.

## Correctness capability matrix and safe future probes

| Capability | Current disposition / next evidence |
|---|---|
| Functional vector output | Verified for this three-element fixture in all four Node WASM launches; prior #59 is separate evidence. |
| Explicit per-thread records | GO for bounded fixed PTX explicit post-run records; all 96 output/record words matched across both geometries and variants. Not live debugging. |
| Actual PC/register trace | Internal source hooks identified; no shipped ABI, no executed hook. |
| Live breakpoint/step | NO-GO on existing ABI; conditional source feasibility only for isolated adapter. Require real pause/resume and output parity. |
| Bounds/missing writes | Verified safe guard behavior and fixture-specific sentinel missing write; no actual illegal access executed or detected. For later checker use allocated ranges, logical object size and access width; negative case intercept before a would-be invalid access; log attempted invalid offset without executing it. No universal memcheck. |
| Shared-memory/barrier/race | Unverified. Start with known safe two-warp shared handoff with barrier and verify all output. For a negative fixture omit ordering but capture accesses through a bounded checker; do not demand wrong numerical output or execute undefined/deadlocking fixture unbounded. Track shared addresses per CTA and synchronization epochs, distinguish RAW/WAR/WAW candidates and atomics; functional scheduler's deterministic ordering is not proof of race freedom. For divergent barrier, use bounded arrival checker or reject before execution; no guaranteed hang claim. |
| Python source mapping | Unverified; actual PTX listing first, source mapping only after compile/debug-info proof. |
| Runtime cost | All four runs reported 586.0625 MiB WASM linear memory capacity; not resident memory or timing-model counts. #87's ~611 MiB timing-mode memory is a distinct backend, not a measurement of functional debugging. Desktop optional research only; no mobile/default, production integration or proprietary tool port. |

Decision: **GO for bounded, explicitly instrumented post-run diagnostic records in an optional desktop research prototype. NO-GO for a live debugger on the shipped ABI, a general sanitizer, mobile-default operation or production integration.** Conditional research-only functional hook/stepping prototype is justified by identified source seams, not demonstrated live execution; separate build authorization and independent D review are required. Its gates are correct output parity, real observed PC/instruction/thread state, non-mutating inspection, actual paused-session state and resume, bounded cancellation/recovery, and measured payload/init/execution/memory costs. Python source mapping, shared/barrier/race checking, arbitrary learner code and native GPU verification remain unverified. #107 is queued until D accepts #106. This report completes the bounded feasibility investigation, not a debugger implementation.
