# Browser performance-mode feasibility — issue #59

**Decision (bounded, 28 November 2026):** do not present performance counters from the shipped CUDA Python runtime. It runs genuine PTX **functionally**, with an A100 timing-model configuration embedded but not an exported, validated timing execution path. Continue browser-first lessons using real functional execution for correctness plus explicitly named analytic evidence. A separate optional timing backend deserves a small feasibility test before any course/runtime change. This is not a finding that performance simulation in WebAssembly is impossible.

**Status (29 November 2026):** binary/source inspection and controlled functional PTX execution complete. The owner-authorized checkout-capable verifier executed the unchanged probe on the exact research head; all 20 launches matched the CPU oracle. Raw logs explicitly confirm functional simulation. The research owner inspected the archived records and independently recalculated all 640 output values and ten address-set models. No GPU cycle, cache-traffic or hardware measurements are claimed. See section 8 for exact evidence and remaining limits; independent review is pending.

## 1. Exact evidence chain

Baseline Python main: [0fe3126a994580be3a40bb035face9df106cf95b](https://github.com/snowch/cuda-python-lab/tree/0fe3126a994580be3a40bb035face9df106cf95b). Read [AGENTS.md](https://github.com/snowch/cuda-python-lab/blob/0fe3126a994580be3a40bb035face9df106cf95b/AGENTS.md), [roadmap](https://github.com/snowch/cuda-python-lab/blob/0fe3126a994580be3a40bb035face9df106cf95b/docs/course-audit/roadmap.md), and #43 [browser-first](https://github.com/snowch/cuda-python-lab/issues/43#issuecomment-7239582775) and [experimental-method](https://github.com/snowch/cuda-python-lab/issues/43#issuecomment-7239649495) decisions. This is an isolated research-only branch; neither PR #61 nor #62 touches this directory. No product, lesson, deployed asset, CI, or other repository changes.

[Python vendor provenance](https://github.com/snowch/cuda-python-lab/blob/0fe3126a994580be3a40bb035face9df106cf95b/vendor/README.md) pins the [C++ V2 manifest](https://github.com/snowch/cuda-cpp-lab/blob/88237c7df5df7a71318f23f73f813c12435a837a/assets/cuda-workbench/manifest.json). The two gzip blobs were fetched independently through GitHub from both repositories at these commits; normalized base64 payloads were exactly equal pairwise (not simply filenames or manifest strings). The compressed Git blob IDs match too.

| File (Python vendor; C++ asset) | Compressed Git blob | gzip bytes | Decompressed bytes |
|---|---|---:|---:|
| gpgpu-sim.js.gz; simGlue-0.bin | dacd48743dcd32152e8fd3795ad62291e0ab3ffd | 37,735 | 163,498 |
| gpgpu-sim.wasm.gz; simWasm-0.bin | 098ee65083fc4b4bbb1afa4baa3490d7615abdc1 | 697,733 | 2,984,982 |

Actual decoded bytes were inspected in the connector's JavaScript execution environment: gzip/DEFLATE decode, SHA-256 over raw bytes (SHA implementation also passed the standard `abc` vector), WASM section 7 parser, glue export assignments, and embedded config byte search. Both raw hashes independently match the manifest and the Python build's expected values:

| File | Raw SHA-256 | gzip SHA-256 |
|---|---|---|
| JS | fdc787d13622f972f89a93ede2835d5ddba4db1992d3f7df360fe3735ad4ee7d | 3785627ef9cbf8280937c15c470d0529da13bcba9cd9c720923d9c5840bec991 |
| WASM | 59fa21ccd1a1f3b4e82e51a7436c925aad72e1b8f415eabee81fbac231708919 | 035607adbcc7a72e3544ce10b7343a35e106339b6f06a219f561c80543c02e9f |

The C++ binary was introduced in [f1b85d5](https://github.com/snowch/cuda-cpp-lab/commit/f1b85d5216846de388306f619426fe18d49e7a76) on 15 November 2026 23:31:10 UTC. Its README at that point identified the cuda-sim-wasm editable-cuda workbench. The nearest preceding workbench module implementation is [49e8f59dbfbf6fe35635fcfa6379d2a13b67da7f](https://github.com/snowch/cuda-sim-wasm/commit/49e8f59dbfbf6fe35635fcfa6379d2a13b67da7f), committed at 23:28:50 UTC. That is a **strong source-provenance candidate**, corroborated by identical interface and full embedded configuration, not a proven bit-for-bit rebuild or an upstream commit embedded in the binary.

At that candidate source:
- [run-module.cc L20–26, L42–62](https://github.com/snowch/cuda-sim-wasm/blob/49e8f59dbfbf6fe35635fcfa6379d2a13b67da7f/workbench/run-module.cc#L20-L62) explicitly sets PTX_SIM_MODE_FUNC=1 on module load; initializes a device with gpgpu_ptx_sim_init_perf; sets empty gpgpu_ptx_sim_info on each entry; calls functional_launch, gpgpu_cuda_ptx_sim_main_func and finish_functional_sim. Initialization's name is not proof of timing-mode execution.
- [experiment/run.sh L32–35, L53–73](https://github.com/snowch/cuda-sim-wasm/blob/49e8f59dbfbf6fe35635fcfa6379d2a13b67da7f/experiment/run.sh#L32-L73) pins Accel-Sim framework 7ba54ded60c4ba0083410c37d22d719166acd6dc, its GPGPU-Sim distribution 4195dd4f229cbf03f4f38c49139ae94d01d23f03 and patches; uses SM80_A100 for the coalescing fixture. [CMake L81–114](https://github.com/snowch/cuda-sim-wasm/blob/49e8f59dbfbf6fe35635fcfa6379d2a13b67da7f/experiment/CMakeLists.txt#L81-L114) embeds that config into run-module and exports only its device ABI and allocation helpers. [Bundler](https://github.com/snowch/cuda-sim-wasm/blob/49e8f59dbfbf6fe35635fcfa6379d2a13b67da7f/workbench/bundle-module.mjs) compresses run-module.js/wasm and hashes raw bytes. The separate trace-replay target is not this artifact.
- The candidate's [GPGPU-Sim patch](https://github.com/snowch/cuda-sim-wasm/blob/49e8f59dbfbf6fe35635fcfa6379d2a13b67da7f/experiment/patches/gpgpu-sim.patch) includes Emscripten compatibility, 64-bit simulated address handling in performance-copy/cache-fill paths, and MMA fixes. A future timing-mode port must retain/test these changes.

Do not confuse the C++ course's separate native CI simulation (GPGPU-Sim distribution c3eeb6d..., SM7_QV100, functional) with the shipped WASM module. See its [validation notes](https://github.com/snowch/cuda-cpp-lab/blob/88237c7df5df7a71318f23f73f813c12435a837a/docs/validation.md#cuda-functional-simulation-in-ci).

## 2. What is actually exposed

Direct inspection of the verified WASM found its full export table (20 exports):

```
memory
__wasm_call_ctors
load_module
allocate_buffer
upload_buffer
download_buffer
launch_kernel
__indirect_function_table
__cxa_free_exception
free
malloc
setThrew
_emscripten_tempret_set
_emscripten_stack_restore
_emscripten_stack_alloc
emscripten_stack_get_current
__cxa_decrement_exception_refcount
__cxa_increment_exception_refcount
__cxa_can_catch
__cxa_get_exception_ptr
```

The actual glue's assignWasmExports maps only the five device entry points above plus malloc/free to public underscore-prefixed Module methods. There is no exported cycle runner, performance counter query, cache reset/readout, instruction count, scheduler control or config setter. The underlying module includes strings such as gpu_sim_cycle, cache-miss-related messages, PTX_SIM_MODE_FUNC and GPGPU-Sim Simulator Version 4.2.0. Those strings demonstrate linked code/data, **not executed counters**. A memory export and indirect function table are not supported counter APIs.

The actual decoded WASM contains the complete 5,435-character [SM80_A100 config](https://github.com/accel-sim/gpgpu-sim_distribution/blob/4195dd4f229cbf03f4f38c49139ae94d01d23f03/configs/tested-cfgs/SM80_A100/gpgpusim.config) verbatim at byte offset 2,942,564 (zero-based; upstream Git blob 83722c23c0a8e8d5aa8fabeb9a045b784663ca92). Selected options:

```
-gpgpu_ptx_sim_mode 0
-gpgpu_ptx_force_max_capability 80
-gpgpu_n_clusters 108
-gpgpu_n_mem 40
-gpgpu_clock_domains 1410:1410:1410:1512
-gpgpu_shader_registers 65536
-gpgpu_shader_core_pipeline 2048:32
-gpgpu_shader_cta 32
-gpgpu_scheduler lrr
-gpgpu_l1_banks 4
-gpgpu_cache:dl1 S:4:128:64,L:T:m:L:L,A:512:64,16:0,32
-gpgpu_l1_latency 34
-gpgpu_shmem_num_banks 32
-gpgpu_cache:dl2 S:128:128:16,L:B:m:L:X,A:192:4,32:0,32
-gpgpu_l2_rop_latency 200
```

The config's default 0 does not override the explicit functional API calls. These settings describe the linked timing model (e.g. 32-lane warp, 108 clusters, cache configuration, lrr scheduler), not actual hardware or the functional engine's observed traffic. Python compiles for compute capability 7.0, which is not the same assertion as the embedded SM80 configuration.

### Python execution path and lifetime

[build.mjs L35–67](https://github.com/snowch/cuda-python-lab/blob/0fe3126a994580be3a40bb035face9df106cf95b/scripts/build.mjs#L35-L67) gunzips, verifies hashes and modifies the original asynchronous Emscripten factory for synchronous instantiation from an already compiled WASM module. [wasm-compiler.mjs](https://github.com/snowch/cuda-python-lab/blob/0fe3126a994580be3a40bb035face9df106cf95b/src/wasm-compiler.mjs) and [vendor README](https://github.com/snowch/cuda-python-lab/blob/0fe3126a994580be3a40bb035face9df106cf95b/vendor/README.md) describe Pyodide 0.27.7, Numba 0.68.1 and llvmlite IR 0.50.0, plus LLVM NVPTX lowering. This is the browser compatibility compiler, not the native Numba-CUDA-MLIR 0.6.0 environment.

[gpgpu-device.mjs](https://github.com/snowch/cuda-python-lab/blob/0fe3126a994580be3a40bb035face9df106cf95b/src/gpgpu-device.mjs) loads translated PTX into the above module and passes an ABI packet of 64-bit values, 32-bit sizes and offsets. It lazily allocates buffers, copies bytes explicitly, and calls launch_kernel synchronously. Device arrays total at most 8 MiB, blocks at most 1024 threads and launches at most 4096 threads; the candidate C++ allocation API additionally rejects an individual allocation over 1 MiB. These are teaching-runner bounds, not simulated hardware capacity. Switching PTX reads back resident buffers, drops their pointers and constructs a new module; same PTX can reuse the module and buffers within one host program. [run-worker.mjs](https://github.com/snowch/cuda-python-lab/blob/0fe3126a994580be3a40bb035face9df106cf95b/src/run-worker.mjs#L29-L37) creates and disposes a device for each Python run. No claim of persistent cache state across Run clicks is warranted.

The wrapper retains at most 12 simulator log lines and surfaces the last six nonempty lines (max 1800 characters) on a WebAssembly RuntimeError; successful report() yields only PTX and successful launch count. [browser-runner.mjs](https://github.com/snowch/cuda-python-lab/blob/0fe3126a994580be3a40bb035face9df106cf95b/src/browser-runner.mjs) renders Python stdout/errors, PTX and a status based on launches. WASM memory bytes track host resource usage, not device memory transactions. The normal successful browser report does not deliver instruction, sector, cache, scheduler, occupancy or GPU-time metrics. The direct ABI log capture in section 8 does include a cumulative functional instruction total (576 then 1152 per fresh module) and host simulation time/rate, not a per-memory-level traffic counter or GPU timing. Configuration and initialization text must not be mistaken for measured counters.

## 3. Controlled executable probe and evidence status

[probe.mjs](probe.mjs) is a standalone Node script (local checks on v22.16.0; full execution on v24.22.3), with no dependencies other than the existing two vendor blobs. It deliberately bypasses the Python compiler using genuine PTX (two distinct global loads; a sum dependent on both; one store). This isolates device ABI/memory behavior and avoids compiler CSE removing repeated loads. It does not yet verify the Python-to-PTX frontend; a subsequent timing investigation must show that actual learner CUDA emits equivalent loads.

Four principal cases use identical 12,288-byte input contents, 128-byte output, one 32-thread block, same instructions and parameter widths, 64 logical loads and 32 logical stores. The selected input locations hold lane+1; all other words are a recognizable nonzero sentinel. Vary lane stride (1 versus 32 words) and second-load gap (0 versus 2048 words). Both load values are required for each of the 32 output sums. The separate-region control changes only lane 7's second operand by +1000, so that lane must return 1016 instead of 16. This is a reuse/disjoint-address probe, **not** a cache-capacity or eviction threshold experiment: the gap is not enough to claim eviction and there are no measured cache events. Repeated launches preserve input within each module and reinitialize output; host copy/readback can affect a timing model, so the script does not label the second run warm cache.

| Case | CPU expected outputs | Analytic aligned sectors for first load | Second load | Distinct sectors across both |
|---|---|---:|---:|---:|
| contiguous-reuse | 2,4,...,64 | 4 | 4 | 4 |
| strided-reuse | same | 32 | 32 | 32 |
| contiguous-disjoint | same | 4 | 4 | 8 |
| strided-disjoint | same | 32 | 32 | 64 |
| disjoint-negative-control | same except lane 7 = 1016 | 4 | 4 | 8 |

Sector values are **address-set calculations**, with aligned 32-byte sectors and four-byte aligned words, not measured transactions or misses. The harness calculates sets using the actual returned base address, verifies every output against two independent CPU expressions, records input/PTX hashes, raw stdout/stderr, launch return codes via assertions, and host elapsed time clearly labeled as host time. Two fresh module instances per case and two launches per instance gave 20 completed launches in the archived handoff (section 8).

### Actual checks completed

- Local Linux x86_64, Node v22.16.0: node --check probe.mjs succeeded; node probe.mjs --oracle-only succeeded. All four primary inputs have SHA-256 17c4ff2f9f52c631978f7a2e0afb04852f2d1477817d04ae45db79982ebe9776; negative-control input SHA-256 3bf9ab839998fa5eb0bebfcdc71323686a73cdfd31f88f4a8af9a1715b235729. PTX text SHA-256 3e16881e5a1c47539da047012d17b4fd8b18a8c79061c47ed18535adcca6fb20. Script SHA-256 34ac5ebac6ba18f260c74acf127094e29b156a6d11d89fa68e9324a0d89dc770; Git blob bdd8608b1043d2989c192c299bbcad33003f5638 matches locally tested bytes.
- Independently read the existing [issue #45 guided run ledger](https://github.com/snowch/cuda-python-lab/blob/0fe3126a994580be3a40bb035face9df106cf95b/docs/testing/issue-45/guided-runs.jsonl) and checked every recorded coalescing output against CPU transpose formula output[col][row] = row * columns + col + 1. All five records (3 wide, 2 narrow; 898 individual values including repeated records) match. These are prior implementer-recorded real simulator outputs, not fresh launches performed here. The existing ledger's sector calculation is analytic, not a hardware/performance-counter measurement.
- Direct static artifact extraction, raw hash and config equality, export table inspection as above. This was not WebAssembly instantiation.

### Historical local execution blocker (resolved by separate verifier)

No checkout is mounted at /workspace; GitHub connector can retrieve encoded source and binary blobs for static inspection but its JavaScript environment exposes no WebAssembly runtime. Local Node and Chromium exist; local Emscripten is absent. The local attempt `git ls-remote https://github.com/snowch/cuda-python-lab.git HEAD` failed (exit 128, could not resolve host github.com). Attempted raw binary transfer into the local executor was also unavailable. With the research script staged locally, `node probe.mjs --inspect-only /tmp/cuda59` failed at the asset read: ENOENT /tmp/cuda59/gpgpu-sim.js.gz. Thus the research owner's local Node WASM execution branch did not run. The separate verifier subsequently supplied fresh output/log evidence (section 8); performance counters remain unmeasured. Neither this failure nor static absence of exported counter APIs demonstrates the simulator cannot perform timing simulation after a rebuild.

Reproduce in a normal cloned repository with the pinned vendored files:

```sh
node --version
node --check docs/research/browser-performance/probe.mjs
node docs/research/browser-performance/probe.mjs --oracle-only > /tmp/oracle.json
node docs/research/browser-performance/probe.mjs --inspect-only > /tmp/artifact-inspection.json
node docs/research/browser-performance/probe.mjs > /tmp/probe-runs.jsonl
```

The final two commands need the genuine bytes and Node WASM execution. Pass a vendor directory as an optional positional argument. Keep raw failures, including stderr. Do not treat a failed module load or unsupported opcode as a passing probe. The separate verifier successfully exercised the direct ABI runner's Emscripten instantiation, PTX syntax, launch packet and fresh module behavior. The conditional browser fallback was unnecessary. If a future direct ABI attempt fails despite correct artifact bytes, test the same two-load kernel through the existing browser runner and inspect emitted PTX; record which layer failed.

## 4. Capability matrix and course decision

| Outcome | Evidence supported now | Needed before making a timing/measurement claim |
|---|---|---|
| Coalescing | Functional correct indexing; analytic aligned address sectors; compare equal useful work and different access patterns | Distinguish per-instruction sectors from cache hits, interconnect requests and DRAM transactions; validate named per-level counters on a separate timing build and misaligned/partial-warp cases |
| Cache reuse/eviction | Real loads and CPU oracle; reuse distance and address-set model | Verify two loads survive lowering; documented L1/L2 policy, set indexing and cold/reset semantics; sweep working set across a named level's capacity, hold launch and access count fixed, validate hit/miss/eviction/writeback counters and a negative control. Do not assert a sharp threshold. |
| Cache associativity | Explicit set/way replacement model | Select addresses using actual configured mapping/hash, same capacity and reuse, vary associativity conflict, record per-set and per-level counters; validate against small hand-calculable sequences |
| Shared bank conflicts | Functional shared memory and barriers; analytic bank groups and broadcast assumptions | Named bank width and load size, warp partition, multicast/broadcast handling; collect conflict/serialization or stall counters on a controlled timing path |
| Warp scheduling / latency hiding | Step model with ready/blocked warps, functional outputs for independent work | Exercise cycle engine with instruction dependencies, same useful work and controlled resident warps; identify scheduler and per-cycle issue/stall definitions |
| Occupancy | Resource-limit calculation under named configuration, block size and shared bytes | Accurate compiled resource metadata; current module sets empty kernel info; validate resource allocation granularities, register count, active warps and achieved occupancy. Native measurement extension. |
| Register pressure | PTX virtual register and code inspection, source-controlled lifetime examples | PTX virtual register declarations are not allocated physical registers or measured spills; obtain actual compiler resource report/SASS and local traffic or use clearly hypothetical model |
| Roofline | Analytic FLOPs and logical payload bounds, assumptions stated; actual functional fused/unfused outputs | Measured or validated simulated traffic at named memory level, credible cycles/time and bandwidth/compute reference; no browser elapsed GPU throughput |
| Native tool operation, events, power/thermal | Attributable captured profiles for interpretation; optional native tracks | Actual NVIDIA GPU/tool proficiency, hardware-specific counter definitions, versions, device metadata and repeat distributions. Jetson shared DRAM differs from discrete GPUs. |

The current module can calculate correct results and expose genuine PTX for supported kernels; it cannot establish performance skills that need measured counters. Maintain separate evidence labels: functional result, analytical quantity, model output, validated timing simulation, captured hardware evidence, live native measurement. Pair real executable CUDA with transparent analytics wherever possible; a model must not imply it interpreted arbitrary learner edits. Neither simulation cycles nor host runtime equals actual GPU time. Preserve Part 1 offline and Part 2/3 browser-first; no mandatory paid hosted GPU.

## 5. Bounded next experiment, not a runtime migration

There is already a promising **separate** trace-driven timing experiment in [cuda-sim-wasm README](https://github.com/snowch/cuda-sim-wasm/blob/f50069617ef63f33322a074faec7a01277689b19/README.md) and its [experiment build](https://github.com/snowch/cuda-sim-wasm/blob/49e8f59dbfbf6fe35635fcfa6379d2a13b67da7f/experiment/CMakeLists.txt#L42-L79). That report attributes native/WASM parity for synthetic A100 coalesced/strided trace replay (4 versus 32 global read requests; 5,497 versus 5,523 simulated cycles) and captured V100 workloads. It describes a 64-bit address fix and physical Lenovo tablet phase timings. These are **previously reported trace-replay results**, not new measurements, not the shipped module, not hardware accuracy evidence, and not editable CUDA→timing execution. Pre-collected traces can support browser profile interpretation but must not be marketed as arbitrary learner-code execution.

Recommended next bounded gate, after review of #59:

1. Use the completed functional probe and archived logs/hashes (section 8) as a correctness baseline. Identify the exact timing entrypoint and resource metadata required in the pinned source. Check if its performance-mode PTX path can execute the same two-load code (rather than simply setting a flag on the functional call). Keep any experiment outside production runtime.
2. If viable, build a separate native + WASM target from pinned sources with explicit cycle loop, resource reports (or justified bounded restrictions), per-kernel structured before/after counter snapshots and defined reset/termination behavior. Test same code/inputs in native simulator and WASM, independently validate outputs, counter definitions and expected relative relationships. Validate PTX path separately from trace replay. Do not invent an instruction/resource report for missing compiler data.
3. For one coalescing and one cache-capacity/control microbenchmark, test aligned/misaligned, repeated/disjoint, and held-out patterns. Require actual counters that distinguish requests, sectors, L1/L2 hits/misses and DRAM traffic when supported. For eviction sweep, choose capacity/address mapping from configuration and ensure actual emitted loads, then include a control with equal arithmetic/access counts and different reuse. Record failures and repeatability.
4. Measure incremental download bytes, instantiated peak host RAM, cold/warm setup, bounded run time, cancellation, offline behavior on representative desktop and physical tablet, and compare against the current baseline (simulator JS+WASM gzip 735,468 bytes; raw 3,148,480 bytes; excludes compiler, wheel and other assets). No new build-size or host cost estimate is claimed because nothing was rebuilt. Timing modes should be optional and independently abortable; preserve existing fast functional worker. Establish useful UX budgets with reviewer before shipping.
5. A go requires named architecture/configuration, repeatable correct outputs, meaningful counters, native/WASM parity for the modeled mechanism, understandable limitations, and acceptable browser cost; otherwise use analytically transparent models plus genuine functional execution and attributable trace/profile exercises. Real GPU measurement remains separately assessed. Do not require exact hardware cycle agreement or infer Jetson timing from an A100 model.

## 6. Verification and handoff limits

Only this directory is in scope. No learner-facing pages changed, so rendered lesson/accessibility tests and instructional UI review are not applicable to this research-only patch. Normal CI remains unmodified; no course tests were run locally. Actual model: GPT-6.2; selected Astra/Sol configuration and effort unavailable to verify in this environment. Independent reviewer owns acceptance and merge. The previously missing genuine execution gate has been addressed by the owner-authorized verifier. Section 8 provides the archived stdout, stderr and verification summary. The research owner did not independently rerun the WASM launches. Timing-mode build, actual counter validation, hardware measurements and editable Python-to-PTX equivalence for these particular two-load probes remain future work, not results of this spike.

## 7. Review correction: durable failure evidence (29 November 2026)

[Independent review](https://github.com/snowch/cuda-python-lab/pull/63#issuecomment-7247674832), finding 2: the correction at [1cd2ad8](https://github.com/snowch/cuda-python-lab/commit/1cd2ad8fe0cde209c1eb5a7475166511b16a4953) puts factory initialization inside the protected attempt, emits synchronous JSONL records as logs/launches occur, and exits nonzero with a stage-specific failure plus fatal record. The oracle and inspect-only modes still emit JSON on success. The earlier script hash in section 3 refers to the original version, not this correction.

**Actual local verification:** reconstructed the exact 9,671-byte corrected probe source from GitHub; local Git blob hash `b73b70708c7cea43dddda8b3ce9de714dfe62e0e` matches the connector result at that commit. SHA-256 `88409784f0528684029eb1e44003cdde98c24c8cca0775106d4b2c331e5dbfd6`. Node v22.16.0, Linux x86_64. Syntax check and CPU oracle exit 0. Both intentionally failing reporting fixtures exit 1; these are synthetic failure-path tests, not simulator measurements.

```sh
node --check docs/research/browser-performance/probe.mjs
node docs/research/browser-performance/probe.mjs --oracle-only > /tmp/oracle.json
node docs/research/browser-performance/probe.mjs --fixture-factory-failure > /tmp/factory.jsonl
# expected exit 1
node docs/research/browser-performance/probe.mjs --fixture-later-failure > /tmp/later.jsonl
# expected exit 1
```

Observed record sequences (parsed from actual stdout):

| Fixture | Retained records | Exit |
|---|---|---:|
| factory | fixture-start; case-start; log stdout index 0; log stderr index 1; case-failed stage=factory logCount=2; fatal | 1 |
| later | fixture-start; repeat 1 case-start, log, synthetic launch-result, case-complete; repeat 2 case-start, synthetic launch-result, stderr diagnostic, case-failed stage=kernel-launch-2 logCount=1; fatal | 1 |

The failed real inspection attempt, `node /tmp/cuda59/probe.mjs --inspect-only /tmp/cuda59`, exited 1 and retained a JSONL fatal record with `Error: ENOENT: no such file or directory, open '/tmp/cuda59/gpgpu-sim.js.gz'`. A fresh checkout attempt using git ls-remote still failed DNS resolution (exit 128); no /workspace checkout is available. The direct raw-asset retrieval route was also unavailable. At that time review finding 1 (genuine PTX launches and diagnostics) was still open; the later execution-only handoff in section 8 addresses it. The successful [CI run 46208456908](https://github.com/snowch/cuda-python-lab/actions/runs/46208456908) was for the corrected script commit above; build and native-mlir succeeded, deploy skipped. CI does not run these standalone probes.

**Historical verification handoff (fulfilled in section 8):** in an existing checkout-capable environment, check out this PR head into an isolated worktree, run the oracle, inspect and full probe with the exact two vendor blobs, preserve stdout JSONL, stderr and exit status, and return those artifacts to the research reviewer/agent. If direct ABI execution fails with verified assets, try the existing browser runner with an equivalent two-load kernel, recording actual emitted PTX, output and failure stage. No shared CI/runtime changes or performance-counter claims are authorized. This is a request for execution evidence only, not for another agent to take over the research branch. The evidence has arrived; acceptance and merge remain the independent reviewer's decision.

## 8. Genuine execution evidence — 29 November 2026

The owner-authorized workstream A verifier ran the unchanged research probe in an isolated checkout at `ab421b84dfcf7d7e25cbe6c63208fb1aa7d23ece`. The [execution handoff](https://github.com/snowch/cuda-python-lab/pull/63#issuecomment-7259365595) links the original [immutable evidence commit](https://github.com/snowch/cuda-python-lab/tree/a3a62946b7b0e9a64830c89a8a83574dcf4ec2ad/docs/research/execution-evidence/issue-59), a direct child of the tested research head containing only nine evidence files. The research owner inspected the original blobs through GitHub, not a new local WASM run. All raw evidence remains accessible at that pinned commit; this report incorporates the results without modifying the verifier's branch or duplicating its 596,125-character JSONL log.

- [Environment and SHA-256 hashes](https://github.com/snowch/cuda-python-lab/blob/a3a62946b7b0e9a64830c89a8a83574dcf4ec2ad/docs/research/execution-evidence/issue-59/environment.log): Node v24.22.3, Linux 6.18.57 x86_64. Probe SHA-256 `88409784f0528684029eb1e44003cdde98c24c8cca0775106d4b2c331e5dbfd6` matches the corrected script in section 7. Both gzip and raw asset hashes match section 1 exactly. [Inspection](https://github.com/snowch/cuda-python-lab/blob/a3a62946b7b0e9a64830c89a8a83574dcf4ec2ad/docs/research/execution-evidence/issue-59/inspect.json) independently enumerates the same 20 WASM exports; no new timing/counter API.
- [Exit statuses](https://github.com/snowch/cuda-python-lab/blob/a3a62946b7b0e9a64830c89a8a83574dcf4ec2ad/docs/research/execution-evidence/issue-59/exit-status.log) record oracle, inspect and full probe exit 0. [Oracle](https://github.com/snowch/cuda-python-lab/blob/a3a62946b7b0e9a64830c89a8a83574dcf4ec2ad/docs/research/execution-evidence/issue-59/oracle.json) identifies the exact PTX and fixture hashes in section 3. [Raw probe stdout](https://github.com/snowch/cuda-python-lab/blob/a3a62946b7b0e9a64830c89a8a83574dcf4ec2ad/docs/research/execution-evidence/issue-59/probe.jsonl) (Git blob `802fd6acf4284c61db6d2a068a55f4e800c69051`) contains 3,102 JSONL records: one start, ten case starts, 3,030 log lines, ten setup records, twenty launch returns, twenty results, ten case completions, one run completion. [Probe stderr](https://github.com/snowch/cuda-python-lab/blob/a3a62946b7b0e9a64830c89a8a83574dcf4ec2ad/docs/research/execution-evidence/issue-59/probe.stderr), [inspect stderr](https://github.com/snowch/cuda-python-lab/blob/a3a62946b7b0e9a64830c89a8a83574dcf4ec2ad/docs/research/execution-evidence/issue-59/inspect.stderr) and [oracle stderr](https://github.com/snowch/cuda-python-lab/blob/a3a62946b7b0e9a64830c89a8a83574dcf4ec2ad/docs/research/execution-evidence/issue-59/oracle.stderr) are empty. All diagnostic records in this run are stdout. The [verifier's README](https://github.com/snowch/cuda-python-lab/blob/a3a62946b7b0e9a64830c89a8a83574dcf4ec2ad/docs/research/execution-evidence/issue-59/README.md) gives reproduction commands including hashes.
- Directly recalculated all 640 output positions from lane index and negative-control rule, rather than relying on the recorded matches flag. Twenty unique case/repeat/launch combinations, twenty return codes 0, and every output correct. Recomputed ten sector models from actual logged input address 3221225472, stride and gap; each agrees with the table in section 3. Output address 3221237760 follows the 12,288-byte input. The sector sets describe addresses, not measured transactions.

| Case | Completed launches | Output checks | Analytic first / second / union sectors |
|---|---:|---|---|
| contiguous-reuse | 4 | 128/128 correct | 4 / 4 / 4 |
| strided-reuse | 4 | 128/128 correct | 32 / 32 / 32 |
| contiguous-disjoint | 4 | 128/128 correct | 4 / 4 / 8 |
| strided-disjoint | 4 | 128/128 correct | 32 / 32 / 64 |
| disjoint-negative-control | 4 | 128/128 correct; lane 7 = 1016 in each | 4 / 4 / 8 |

The raw logs identify GPGPU-Sim 4.2.0, build `gpgpu-sim_git-commit-4195dd4_modified_9.0.`, consistent with the candidate distribution. Twenty entries say “Performing Functional Simulation, executing kernel probe...”. Ten completion lines say 576 instructions simulated, ten say 1152; each fresh module's two launches show the increasing cumulative functional instruction count. This equals 18 simulated thread instructions × 32 threads for the first launch, twice that after the second. All access patterns have the same logged totals. These are functional instruction counts, not issue cycles, occupancy, cache traffic, or measured throughput. The logs also display the embedded default `-gpgpu_ptx_sim_mode 0`, but actual execution explicitly reports functional mode. Configuration options and memory-statistics initialization are not results; no usable per-launch cache hit/miss/eviction or GPU-cycle measurement was found. Host elapsed milliseconds and simulator host instruction-rate output are not GPU times.

**Decision after execution:** retain genuine functional execution plus transparent address calculations in the current course. The equal correct results despite different access sets establish the probe as a correctness-controlled baseline, not a performance comparison or a cache eviction experiment. A separate timing-mode PTX feasibility gate with validated counters and resource metadata is warranted only as a newly authorized bounded task. Do not claim native/WASM timing parity, Python compiler equivalence for the two-load probe, or a new backend download/host cost without measurements. No production changes, no new simulation build, no physical GPU measurements. This completes the previously missing functional experiment evidence for reviewer disposition; it is not an approval or merge.
