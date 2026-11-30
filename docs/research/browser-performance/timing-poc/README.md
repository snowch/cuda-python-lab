# Editable PTX timing-mode feasibility — issue #87

## Status and decision (30 November 2026)

**Gate 1 passed; Gate 2 fixed PTX timing-model execution passed in native-host and Node WebAssembly on the standard runner.** The bounded synchronous adapter has executed a real grid with all 32 outputs correct and matching simulated cycles. This is neither a general editable PTX API nor browser-worker or physical-GPU validation. No comparative cache/transaction/warp-stall validation or browser overhead measurements yet. No-go for course integration now; #87 stays open for Gates 3–4. Historical source-only and Gate 1 findings below are retained as dated evidence.

Base: [bc08dd70bbf02bed6da6ef4bc9fd6b1b18a8adf5](https://github.com/snowch/cuda-python-lab/tree/bc08dd70bbf02bed6da6ef4bc9fd6b1b18a8adf5). Read AGENTS.md, vendor/README.md, accepted [#59 report](../README.md) and its pinned evidence index. #59/PR #63 are complete; do not rerun the functional suite simply to reproduce that evidence. The only other open PR at start, #86, has no overlap with this directory. Actual model: GPT-6.2; selected Astra variant and effort unknown.

## Initial source findings (historical; not execution)

Read the following source at the exact revisions; no changes to external repositories.

- [Candidate workbench run-module.cc](https://github.com/snowch/cuda-sim-wasm/blob/49e8f59dbfbf6fe35635fcfa6379d2a13b67da7f/workbench/run-module.cc): explicitly sets PTX_SIM_MODE_FUNC=1, sets empty gpgpu_ptx_sim_info, constructs a grid and invokes functional_launch, gpgpu_cuda_ptx_sim_main_func, finish_functional_sim. Setting an environment flag alone does not replace that explicit path. #59 established candidate source provenance, not a bit-identical rebuild.
- [Candidate run.sh](https://github.com/snowch/cuda-sim-wasm/blob/49e8f59dbfbf6fe35635fcfa6379d2a13b67da7f/experiment/run.sh) pins Accel-Sim 7ba54ded60c4ba0083410c37d22d719166acd6dc, GPGPU-Sim distribution 4195dd4f229cbf03f4f38c49139ae94d01d23f03, zstd f8745da6ff1ad1e7bab384bd1f9d742439278e99 and CUDA header packages nvidia-cuda-runtime-cu12==12.8.90, nvidia-cuda-nvcc-cu12==12.8.93; uses CMake -O1, emcmake for WASM, Bison/Flex, and copies SM80_A100 config. [CMakeLists](https://github.com/snowch/cuda-sim-wasm/blob/49e8f59dbfbf6fe35635fcfa6379d2a13b67da7f/experiment/CMakeLists.txt) builds separate trace-replay, run-ptx and run-module targets. The trace frontend uses pre-collected traces; not an arbitrary PTX timing path. The candidate [patch](https://github.com/snowch/cuda-sim-wasm/blob/49e8f59dbfbf6fe35635fcfa6379d2a13b67da7f/experiment/patches/gpgpu-sim.patch) changes simulator, L2 and simulated-address code; preserve these patches and test memory address width. Patch blob d8b5014c132e7ddd761b392b06348d9da485a4a9; it does not patch gpgpusim_entrypoint.cc. The candidate-documented Emscripten 4.0.23 SDK was used successfully for the Gate 1 functional candidate build below; timing-mode compilation has not been tested.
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

Source proof only: this gives a credible route, not a validated implementation. Empty kernel metadata in the current functional module is unacceptable as an occupancy/resource claim; for the first fixed probe use real ptxas resource metadata or an explicitly bounded, justified restriction after inspecting resource-allocation paths. If metadata cannot be obtained, report that limitation and do not publish occupancy/spill conclusions. Preserve the license notices and record exact patched source hashes and actual compiler versions before distributing artifacts; license verification and repeat-build reproducibility remain open; one successful pinned functional build is documented below.

## Historical local executable blocker (29 November, observed 20:48:10 UTC)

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

In that historical workspace, Gate 1 stopped **before checkout, dependency installation, configuration or compilation**. The verifier's existing lesson worktrees were left intact. Remote access is no longer the blocker in that workspace; a provisioned toolchain and sufficient isolated scratch are. The exact SDK and successful build were subsequently verified on the isolated standard runner; the minimum disk requirement remains unknown. At that preflight, there were no timing binaries, timing launches, timing correctness results, simulated counter values or browser performance samples. Gates 2–4 were unattempted. Existing course [CI on the original research head](https://github.com/snowch/cuda-python-lab/actions/runs/46308653826) passed but does not execute a timing prototype.

## Standard-runner Gate 1 evidence (29 November 2026, 23:28–23:31 UTC)

Owner-authorized [infrastructure PR #92](https://github.com/snowch/cuda-python-lab/pull/92), exact head `cb5e2cb33806e30d5485a7888be863201fcf4ad7`, checkout merge SHA `b9bc3ae6ee3655b30b522e9cb1b50e24959d7a2f`. The initial workflow had an invalid job-level runner.temp context; the corrected head initializes paths in a shell step. [Research run 46323466849](https://github.com/snowch/cuda-python-lab/actions/runs/46323466849) succeeded; [job log](https://github.com/snowch/cuda-python-lab/actions/runs/46323466849/job/141536735610) and [diagnostic archive](https://github.com/snowch/cuda-python-lab/actions/runs/46323466849/artifacts/15334184151) inspected by C. Archive CRC valid; independently calculated ZIP SHA256 `4e0ae1ddafa68badd524edef121acc8e69751629656f4d9e56c49853c3f5de9e` matches upload metadata (21 files, expires 13 December 2026). Provision exit=0; result stage=candidate-build-complete, exit=0. [Detailed infrastructure readiness handoff](https://github.com/snowch/cuda-python-lab/pull/92#issuecomment-7264678662).

- Standard Ubuntu 24.04.5 runner, 85G free before provisioning, 83G after provisioning and build (rounded df -h). 8 GiB preflight threshold provisional, not a measured minimum. Job about 2m46s, not kernel elapsed time.
- Emscripten 4.0.23 (compiler `7a5d93b50f6a3a35e85a0d2fc9e667b8498e6aed`, SDK checkout `c0bb220cb6e6f4e0fabb6f6db9efd53390ef5e56`), CMake 3.31.6, Ninja 1.13.2, Bison 3.8.2, Flex 2.6.4, GCC/G++ 13.3.0, Python 3.12.3, Node 22.23.5. All four source revisions and both CUDA header packages match the pinned recipe above. CMake -O1, parallel 2; native and emcmake WASM builds.
- Patch SHA256: Accel-Sim `c27c47cfd056f7477edb12ff6c0ddc75ce4ea5e62d34604dd68f1dc289a8d0fd`, GPGPU-Sim `59d445e212046fae482158cdbf03107d30bdb090dd2e53c0d5a7fcea3b587e7d`. Applied diffs archived. Independently verified archived SM80_A100 config SHA256 `22db9028ce5326ba07ddd7974c9aa996a358cdff395fecaa1ddee5f7f2307ebb`, Git blob `83722c23c0a8e8d5aa8fabeb9a045b784663ca92` matches #59.
- Runner-reported compiled artifacts (binary bytes not uploaded, so hashes not independently recomputed):

| Functional candidate artifact | Raw bytes | Gzip bytes | SHA256 |
|---|---:|---:|---|
| native run-ptx | 3917952 | 1385478 | `853abf3ec3d3b1560ed601d0fba37ea61bff9ef9c713a6d77c8095942e3adcb2` |
| run-module.js | 163501 | 37837 | `c57434248d1f5d300584e485dc7023b162784b8737fb36d1be9a934219f7890f` |
| run-module.wasm | 2982407 | 700526 | `831af681d2f33b07576dc09b05278c1e678e61a9933f54cced4fc5773661a329` |

No PTX launch in this run, functional ABI unchanged. License path inventories for candidate and GPGPU-Sim empty; source notices must be inspected before distribution. No byte-identical rebuild claim. [Ordinary CI 46323466874](https://github.com/snowch/cuda-python-lab/actions/runs/46323466874) passed separately. No new timing counter, browser runtime measurement, or GPU hardware evidence.

**Decision:** the build environment blocker is resolved for the functional candidate. Gate 1 toolchain/build passed, not a timing-adapter build. Conditional source feasibility only; no-go for integration. Keep #87 open. After independent infrastructure review, proceed with the isolated timing adapter and Gate 2 first fixed probe, stopping on its first actual blocker. The report can be reviewed separately under [D's bounded scope decision](https://github.com/snowch/cuda-python-lab/pull/89#issuecomment-7264366033). Actual model GPT-6.2; variant/effort unknown.

## Gate 2 — fixed-probe timing execution (30 November 2026)

### Exact evidence and reproduction

PR #95 branch `research/87-timing-gate2`, original pinned main `4c656558d038ce7c6df08f7b6381dfdecc2509fc`; executed head `5f9b0f7a131e648dbca1a853a5df516239a889ae`, runner checkout merge ref `af90de45fb0ff7592ae1cf83fc33de3e33b5fd3c`. [Research run 46342739543](https://github.com/snowch/cuda-python-lab/actions/runs/46342739543) and [ordinary CI 46342739549](https://github.com/snowch/cuda-python-lab/actions/runs/46342739549) both completed successfully. C read the actual [job log](https://github.com/snowch/cuda-python-lab/actions/runs/46342739543/job/141597941076): both oracle verification lines report UID 1, 5558 cycles, 32/32 values and 11516 event-loop iterations. The [archive](https://github.com/snowch/cuda-python-lab/actions/runs/46342739543/artifacts/15343211063) is 65,646 bytes (expires 14 December 2026); GitHub digest `b768288ae021dc1f94d55ea4ca6c77eb17efe04bf4266b465391e81f505618e9`. D independently downloaded it, matched digest and CRC, verified all four input hashes and checkout/event identity, and read both raw simulator logs ([independent artifact verification](https://github.com/snowch/cuda-python-lab/pull/95#issuecomment-7267693813)). C did not download/re-hash the ZIP in this run; the raw-log details below are explicitly attributed to D. Retain these run and artifact IDs even after retention expiry; this summary is not a substitute for archived raw logs.

Inputs at executed head: [adapter](https://github.com/snowch/cuda-python-lab/blob/5f9b0f7a131e648dbca1a853a5df516239a889ae/docs/research/browser-performance/timing-poc/gate2-probe.cc), [PTX](https://github.com/snowch/cuda-python-lab/blob/5f9b0f7a131e648dbca1a853a5df516239a889ae/docs/research/browser-performance/timing-poc/gate2-probe.ptx), [runner](https://github.com/snowch/cuda-python-lab/blob/5f9b0f7a131e648dbca1a853a5df516239a889ae/docs/research/browser-performance/timing-poc/build-preflight.sh), [oracle](https://github.com/snowch/cuda-python-lab/blob/5f9b0f7a131e648dbca1a853a5df516239a889ae/docs/research/browser-performance/timing-poc/verify-gate2.py). C extracted the C++ raw string and compared the complete 730-character string with the external PTX fetched at the same SHA: exact equality, including trailing newline. PTX blob `a2b4319761230deb8ba2fbb43af67502e26f3831`; adapter blob `c88250c069ae188172b6ae34df08c3f8087efc82`. This source check does not rehash runner binaries. Reproduce via the isolated workflow on the research branch, or provision the pinned tools and invoke `bash docs/research/browser-performance/timing-poc/build-preflight.sh "$EVIDENCE" "$SCRATCH" gate2`. No paid runner or external repo changes.

Same candidate, upstream revisions and packages as Gate 1; preflight pins Emscripten 4.0.23, CMake -O1, SM80_A100 config SHA256 `22db9028ce5326ba07ddd7974c9aa996a358cdff395fecaa1ddee5f7f2307ebb` (script fails if it differs). ptxas -v -arch=sm_80 reports 12 registers; script requires zero stack/spill/shared allocation. PTX .version 6.4/.target sm_70 is interpreted by the simulator, not executed as physical SASS. One grid, one block, 32 threads, two global loads per thread, stride=1/gap=0, same aligned 3072-element input and 32-element output as #59. All expected outputs are 2,4,...,64. Addresses restricted to non-overlapping, aligned, 32-bit-representable simulated pointers; no memory-capacity API. Direct timing engine launch bypasses stream-queue/host launch overhead; configured thread-block latency remains included.

### Failure history and correction

- [First run 46330796791](https://github.com/snowch/cuda-python-lab/actions/runs/46330796791): native build and launch, no completion within 100000 events; [D verified](https://github.com/snowch/cuda-python-lab/pull/95#issuecomment-7265983133) no oracle or WASM run.
- [Diagnostic run 46336499468](https://github.com/snowch/cuda-python-lab/actions/runs/46336499468): corrected uninitialized stream ID; at 48255 core cycles a resident CTA had zero committed instructions, repeated PC0 in instruction buffer, diagnostic dump itself crashed; [D verified](https://github.com/snowch/cuda-python-lab/pull/95#issuecomment-7266812847). Stream-ID correction alone did not resolve the stall.
- [Successful run 46342739543](https://github.com/snowch/cuda-python-lab/actions/runs/46342739543): restored ordinary upstream launch's do_pdom/set_pdom predecode sequence, removed unsafe terminal dump, retained unchanged PTX, configuration, 100000-event and 180s process bounds. D verified decoded size changed from 0 (raw 8) to 8, distinct PCs 0 and 8, and both paths completed. Evidence strongly supports missing predecode as the stall explanation; not an isolated ablation of every code change.

### Observed fixed-grid results

| Observation | Native host | Node WASM |
|---|---:|---:|
| Completed kernel UID | 1 | 1 |
| All output values correct | 32/32 | 32/32 |
| Grid-local simulated cycles | 5558 | 5558 |
| Event-loop iterations (not cycles) | 11516 | 11516 |
| Raw gpu_sim_insn (D archive inspection) | 576 | 576 |
| Raw L2 accesses / misses (D archive inspection, not validated comparative metric) | 8 / 0 | 8 / 0 |

Runner stage `gate2-fixed-native-node-complete`, exit 0; both logs contain GATE2_PASS. 5000 configured TB launch-latency cycles dominate the 5558 total; do not interpret as measured hardware kernel latency. Raw instruction/cache values are evidence of emitted stats, not validated counter semantics, cache coldness or memory transaction counts. Only one fixed case per backend; no repeatability distribution. Native host here means simulator compiled for CPU, not native GPU. Node WASM uses a standalone process, not browser worker. No editable input/API, warm cache retention, measured wall-clock browser latency, memory peak, cancellation, scaling, occupancy or hardware validation. No current timing-artifact size claim because C has not read the raw size manifest in this run. Gate 3 must validate comparative counters; Gate 4 must validate browser-worker costs and isolation.

Decision: fixed PTX timing engine feasibility experimentally established for this configuration; general editable PTX browser backend remains conditional. Keep #87 open; no production integration. Actual model GPT-6.2, selected variant and effort unknown. No new simulator execution was performed to write this report.

## Bounded execution gates (Gates 1–2 passed; Gates 3–4 pending)

Use a checkout-capable, network-enabled isolated environment with the actual toolchain. No writes to other repositories, shared course CI or production course files; only the owner-authorized isolated research workflow may be used. Use a disposable local checkout of the pinned candidate and upstream dependencies as build inputs only. Return immutable evidence (raw logs/config/input/output, hashes, exact source/patch diff, commands and exit statuses) to research owner for incorporation on this branch. Do not edit this branch without ownership authorization. Start by reporting checkout/toolchain availability; stop on a reproducible blocker.

Gate 1 (functional candidate build complete; subsequent timing adapter build passed in Gate 2): record source and patch hashes, license files, compiler, CMake/Bison/Flex versions, CUDA header packages, Emscripten SDK and full CMake/link flags. Follow pinned run.sh's dependency setup in scratch storage; its default compare.cjs path is trace replay, **not** the desired experiment. Build only isolated timing test targets (native and WASM) from the pinned candidate, adding a synchronous single-grid timing adapter if needed. Inspect and retain the 64-bit address patch; record exact modifications. Match configuration hash to #59 (SM80_A100; upstream config Git blob 83722c23c0a8e8d5aa8fabeb9a045b784663ca92). If a smaller model is required, explicitly report different configuration and keep like-for-like native/WASM comparisons; never label it the same A100 experiment.

Gate 2 (fixed native-host/Node test passed; browser-worker execution remains Gate 4): first test one fixed #59 two-load probe with its CPU oracle, one block of 32 threads, original aligned input and parameter layout. Verify actual PTX, resources, real timing launch, completed UID, correct all output values, and nonzero reported cycle count. Bound cycles and wall time; terminate/recreate the disposable worker on limit, error or cancellation and retain diagnostics. Test native and WASM with identical source, config and flags where meaningful. If this gate fails, capture precise stage and stop rather than running a large suite. Never substitute trace replay or functional execution.

Gate 3: if Gate 2 passes, compare contiguous versus strided with identical useful work, same launch, input allocation and initialized values; vary source PTX access computation (not just parameters) at least once and hash both versions. Use #59 oracle/address model as baseline, not as observed traffic. Repeat each cold launch three times in fresh instances; record cache configuration and any upload-induced cache fill (fresh instance is not proof of cold caches after copies). Repeat warm launches only with verified retention semantics, record before/after counters, cache states/reset assumptions, missing fields and variation. Distinguish per-warp sectors from downstream requests, cache access/hit/miss/reservation failures and DRAM traffic. Record raw simulator stats rather than invent a schema value. Require all outputs correct; capture native/WASM counter parity or explain discrepancies. A small fixed probe is not a cache capacity or occupancy benchmark.

Gate 4: if Gate 3 passes, host a minimal standalone worker page and run real Chromium, recording raw and gzip bytes separately for JS, WASM and data/config, actual cold initialization and warm launch elapsed host milliseconds, measurement method/limits for peak memory, cancellation and a bounded scaling case. Report versions, platform, timings for each repeat and failure/timeout status. Current functional artifact baseline is 735,468 gzip bytes / 3,148,480 raw bytes JS+WASM only; don't confuse this with new timing artifact size. Do not report simulated cycles as browser milliseconds or physical GPU performance. Physical device and hardware counter validation remain separate gates.

Return evidence even on failure. The research owner will reconcile the decision and request independent review. Until comparative counter validation and browser-worker feasibility are established and independently reviewed, retain functional simulator + transparent analytics in the course.
