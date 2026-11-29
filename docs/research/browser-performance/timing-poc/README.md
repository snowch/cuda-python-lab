# Editable PTX timing-mode feasibility — issue #87

## Status and decision (29 November 2026)

**Blocked at Gate 1 in both available execution environments; conditional feasibility only.** Upstream source exposes a real timing-engine lifecycle and reports candidate statistics. The shipped course ABI is explicitly functional; no actual timing-mode launch, new binary, validated counter, browser overhead or hardware measurement has been produced for #87. Do not integrate this backend yet. This is a research-only draft, not READY_FOR_REVIEW.

Base: [bc08dd70bbf02bed6da6ef4bc9fd6b1b18a8adf5](https://github.com/snowch/cuda-python-lab/tree/bc08dd70bbf02bed6da6ef4bc9fd6b1b18a8adf5). Read AGENTS.md, vendor/README.md, accepted [#59 report](../README.md) and its pinned evidence index. #59/PR #63 are complete; do not rerun the functional suite simply to reproduce that evidence. The only other open PR at start, #86, has no overlap with this directory. Actual model: GPT-6.2; selected Astra variant and effort unknown.

## Verified source findings (not execution)

Read the following source at the exact revisions; no changes to external repositories.

- [Candidate workbench run-module.cc](https://github.com/snowch/cuda-sim-wasm/blob/49e8f59dbfbf6fe35635fcfa6379d2a13b67da7f/workbench/run-module.cc): explicitly sets PTX_SIM_MODE_FUNC=1, sets empty gpgpu_ptx_sim_info, constructs a grid and invokes functional_launch, gpgpu_cuda_ptx_sim_main_func, finish_functional_sim. Setting an environment flag alone does not replace that explicit path. #59 established candidate source provenance, not a bit-identical rebuild.
- [Candidate run.sh](https://github.com/snowch/cuda-sim-wasm/blob/49e8f59dbfbf6fe35635fcfa6379d2a13b67da7f/experiment/run.sh) pins Accel-Sim 7ba54ded60c4ba0083410c37d22d719166acd6dc, GPGPU-Sim distribution 4195dd4f229cbf03f4f38c49139ae94d01d23f03, zstd f8745da6ff1ad1e7bab384bd1f9d742439278e99 and CUDA header packages nvidia-cuda-runtime-cu12==12.8.90, nvidia-cuda-nvcc-cu12==12.8.93; uses CMake -O1, emcmake for WASM, Bison/Flex, and copies SM80_A100 config. [CMakeLists](https://github.com/snowch/cuda-sim-wasm/blob/49e8f59dbfbf6fe35635fcfa6379d2a13b67da7f/experiment/CMakeLists.txt) builds separate trace-replay, run-ptx and run-module targets. The trace frontend uses pre-collected traces; not an arbitrary PTX timing path. The candidate [patch](https://github.com/snowch/cuda-sim-wasm/blob/49e8f59dbfbf6fe35635fcfa6379d2a13b67da7f/experiment/patches/gpgpu-sim.patch) changes simulator, L2 and simulated-address code; preserve these patches and test memory address width. Patch blob d8b5014c132e7ddd761b392b06348d9da485a4a9; it does not patch gpgpusim_entrypoint.cc. Exact Emscripten version for the timing candidate remains to be established; do not assume the Numba wheel's Emscripten version applies.
- [Upstream gpgpusim_entrypoint.cc L69–86](https://github.com/accel-sim/gpgpu-sim_distribution/blob/4195dd4f229cbf03f4f38c49139ae94d01d23f03/src/gpgpusim_entrypoint.cc#L69-L86) demonstrates the actual sequential timing loop: init, active/cycle/deadlock_check, print_stats, update_stats. [L420–425](https://github.com/accel-sim/gpgpu-sim_distribution/blob/4195dd4f229cbf03f4f38c49139ae94d01d23f03/src/gpgpusim_entrypoint.cc#L420-L425) exposes gpgpu_opencl_ptx_sim_main_perf, but it posts/waits on semaphores and assumes a running simulation thread. It is not a safe drop-in call for the single-threaded WASM module. Prefer a bounded synchronous cycle loop in a disposable worker, using verified lifecycle ordering rather than an untested blind substitution.
- [stream_manager.cc L185–212](https://github.com/accel-sim/gpgpu-sim_distribution/blob/4195dd4f229cbf03f4f38c49139ae94d01d23f03/src/stream_manager.cc#L185-L212) selects performance launch via can_start_kernel, launch latency, set_cache_config and launch. [gpu-sim.h L610–631](https://github.com/accel-sim/gpgpu-sim_distribution/blob/4195dd4f229cbf03f4f38c49139ae94d01d23f03/src/gpgpu-sim/gpu-sim.h#L610-L631) makes cycle/init/active/finished_kernel and limit checks public. [gpu-sim.cc L1364–1479](https://github.com/accel-sim/gpgpu-sim_distribution/blob/4195dd4f229cbf03f4f38c49139ae94d01d23f03/src/gpgpu-sim/gpu-sim.cc#L1364-L1479) shows active can return false on a limit/deadlock as well as normal completion; update_stats accumulates cycles and resets grid-local fields. A mere loop exit or successful API return cannot certify completion. Verify expected finished kernel UID, no limit/deadlock, outputs and lifecycle; collect per-grid counters before update_stats. Treat warm/cache retention as an experiment, not an assumption.
- [gpu-sim.cc L1713–1793](https://github.com/accel-sim/gpgpu-sim_distribution/blob/4195dd4f229cbf03f4f38c49139ae94d01d23f03/src/gpgpu-sim/gpu-sim.cc#L1713-L1793) prints cycle and instruction totals, occupancy, congestion, aggregate core cache breakdown and scheduler stats. These are source-level candidates, not actual observations or validated exposure. The names gpu_stall_dramfull and gpu_stall_icnt2sh correspond to interconnect congestion fields, **not** generic warp stall causes. Do not treat total core cache stats as global-load L1/L2 transactions; trace exact per-level event types and reset policies before extraction.

| Candidate | Source-level finding | #87 measurement |
|---|---|---|
| Grid-local simulated cycles | gpu_sim_cycle before update_stats | unavailable |
| Aggregate cycles | gpu_tot_sim_cycle printed as total + current | unavailable |
| Cache access breakdown | core cache aggregation and cache stats printer | unavailable; need named level/access type/miss semantics |
| Memory transactions | investigate per-level counters; analytic sectors are not transactions | unavailable |
| Warp stalls | scheduler statistics printer; congestion counters alone insufficient | unavailable |
| Host cost | requires running standalone module/worker | unavailable |

Source proof only: this gives a credible route, not a validated implementation. Empty kernel metadata in the current functional module is unacceptable as an occupancy/resource claim; for the first fixed probe use real ptxas resource metadata or an explicitly bounded, justified restriction after inspecting resource-allocation paths. If metadata cannot be obtained, report that limitation and do not publish occupancy/spill conclusions. Preserve the license notices and record exact patched source hashes and actual compiler versions before distributing artifacts; license verification/build reproducibility remain open.

## Local executable blocker (observed 20:48:10 UTC)

```
pwd -> /
git rev-parse --show-toplevel -> fatal: not a git repository (or any of the parent directories): .git
node --version -> v22.16.0
cmake --version -> cmake version 3.31.6
chromium --version -> Chromium 144.0.7559.96 built on Debian GNU/Linux 13 (trixie)
command -v emcc emcmake bison flex -> none available
ls -ld /workspace /opt/emsdk /usr/local/emsdk -> all absent
```

Previous #59 attempt to obtain the checkout failed DNS resolution; no repeated clone attempts this run. GitHub source access works but does not supply a native compiler environment. No configure, compilation, native timing execution, WASM instantiation or browser benchmark performed. No claimed execution of #87 tests.

## Checkout-capable verifier preflight (29 November 2026, 22:10:05 UTC)

[Execution-only handoff result, role A](https://github.com/snowch/cuda-python-lab/pull/89#issuecomment-7263462554), explicitly scoped to research head `c02c7ad481e806a653c67625e906c09fd549ab1d`. This is verifier-reported command evidence, not a C rerun or archived raw build log. Role D subsequently confirmed the evidence gap on the [coordination board](https://github.com/snowch/cuda-python-lab/issues/88#issuecomment-7261810295). No branch takeover or repeated #59 experiments.

| Check | Reported observation |
|---|---|
| `gh api repos/snowch/cuda-sim-wasm/commits/49e8f59dbfbf6fe35635fcfa6379d2a13b67da7f --jq .sha` | Exact candidate SHA returned. |
| `git ls-remote https://github.com/snowch/cuda-sim-wasm.git HEAD` | Succeeded; remote HEAD f50069617ef63f33322a074faec7a01277689b19 is **not** the candidate. |
| `command -v emcc emcmake bison flex ninja cmake clang` | None found on PATH. |
| `ls -ld /opt/emsdk /usr/local/emsdk /usr/bin/cmake` | All absent. |
| Available tools | GCC/G++ 14.2.0, Node v24.22.3, Chromium 156.0.8078.79. |
| `df -h /workspace` | Overlay 32G total, 29G used, 1.1G available (97% used). |

Gate 1 stopped **before checkout, dependency installation, configuration or compilation**. The verifier's existing lesson worktrees were left intact. Remote access is no longer the blocker in that workspace; a provisioned toolchain and sufficient isolated scratch are. Neither the required exact Emscripten version nor a minimum disk requirement has been measured; do not invent either. There are no new timing binaries, actual timing launches, correctness results, simulated counter values, browser performance samples or raw build logs. Gates 2–4 remain unattempted. Existing course [CI on the original research head](https://github.com/snowch/cuda-python-lab/actions/runs/46308653826) passed but does not execute a timing prototype.

**Decision:** conditional feasibility at source level; execution blocked at Gate 1 in both available environments. No-go for course integration now, not evidence that a WASM timing backend is technically impossible or too slow. Retain the existing functional/analytic course. To reopen the experiment, supply an isolated network-enabled checkout environment with Emscripten/emcmake, CMake, Bison/Flex, the pinned build dependencies and sufficient scratch (measure actual availability before installation), then resume Gate 1 and advance only on genuine evidence. Do not repeat identical preflight requests without a material environment change. Independent reviewer may assess the bounded blocked report; no READY_FOR_REVIEW or approval is implied by this update. Actual model GPT-6.2; variant/effort unknown.

## Bounded execution handoff (preflight returned; build and experiments not performed)

Use a checkout-capable, network-enabled isolated environment with the actual toolchain. No writes to other repositories, shared CI or production course files. Use a disposable local checkout of the pinned candidate and upstream dependencies as build inputs only. Return immutable evidence (raw logs/config/input/output, hashes, exact source/patch diff, commands and exit statuses) to research owner for incorporation on this branch. Do not edit this branch without ownership authorization. Start by reporting checkout/toolchain availability; stop on a reproducible blocker.

Gate 1: record source and patch hashes, license files, compiler, CMake/Bison/Flex versions, CUDA header packages, Emscripten SDK and full CMake/link flags. Follow pinned run.sh's dependency setup in scratch storage; its default compare.cjs path is trace replay, **not** the desired experiment. Build only isolated timing test targets (native and WASM) from the pinned candidate, adding a synchronous single-grid timing adapter if needed. Inspect and retain the 64-bit address patch; record exact modifications. Match configuration hash to #59 (SM80_A100; upstream config Git blob 83722c23c0a8e8d5aa8fabeb9a045b784663ca92). If a smaller model is required, explicitly report different configuration and keep like-for-like native/WASM comparisons; never label it the same A100 experiment.

Gate 2: first test one fixed #59 two-load probe with its CPU oracle, one block of 32 threads, original aligned input and parameter layout. Verify actual PTX, resources, real timing launch, completed UID, correct all output values, and nonzero reported cycle count. Bound cycles and wall time; terminate/recreate the disposable worker on limit, error or cancellation and retain diagnostics. Test native and WASM with identical source, config and flags where meaningful. If this gate fails, capture precise stage and stop rather than running a large suite. Never substitute trace replay or functional execution.

Gate 3: if Gate 2 passes, compare contiguous versus strided with identical useful work, same launch, input allocation and initialized values; vary source PTX access computation (not just parameters) at least once and hash both versions. Use #59 oracle/address model as baseline, not as observed traffic. Repeat each cold launch three times in fresh instances; record cache configuration and any upload-induced cache fill (fresh instance is not proof of cold caches after copies). Repeat warm launches only with verified retention semantics, record before/after counters, cache states/reset assumptions, missing fields and variation. Distinguish per-warp sectors from downstream requests, cache access/hit/miss/reservation failures and DRAM traffic. Record raw simulator stats rather than invent a schema value. Require all outputs correct; capture native/WASM counter parity or explain discrepancies. A small fixed probe is not a cache capacity or occupancy benchmark.

Gate 4: if Gate 3 passes, host a minimal standalone worker page and run real Chromium, recording raw and gzip bytes separately for JS, WASM and data/config, actual cold initialization and warm launch elapsed host milliseconds, measurement method/limits for peak memory, cancellation and a bounded scaling case. Report versions, platform, timings for each repeat and failure/timeout status. Current functional artifact baseline is 735,468 gzip bytes / 3,148,480 raw bytes JS+WASM only; don't confuse this with new timing artifact size. Do not report simulated cycles as browser milliseconds or physical GPU performance. Physical device and hardware counter validation remain separate gates.

Return evidence even on failure. The research owner will reconcile the decision and request independent review. Until a genuine timing path is executed and validated, retain functional simulator + transparent analytics in the course.
