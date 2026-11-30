# Gate 3: controlled comparative timing evidence (#87)

## Disposition

Comparative timing and selected memory counters are experimentally supported for two exact PTX sources on the pinned native and Node WebAssembly simulator, with upload-seeded L2. This is not hardware validation or a browser result. Cold-L2 behavior and a repeated grid in one instance are not tested. Gate 4 remains open; optional production integration is out of scope.

## Provenance and raw evidence

- Executed PR #98 head `b28b9295c2ab504f350c5ee55192315c6732e08a`, pinned base `e4b22acdb8cd0a64320024af90e8ad68932906b8`, checkout merge SHA `8e0f1d17699ce387c20ad3b0f3e9cf94fa69ace9`, as recorded in course-checkout.txt. [Research run](https://github.com/snowch/cuda-python-lab/actions/runs/46365488374), [ordinary CI](https://github.com/snowch/cuda-python-lab/actions/runs/46365488433): both successful on executed head.
- [Raw ZIP artifact 15352376950](https://github.com/snowch/cuda-python-lab/actions/runs/46365488374/artifacts/15352376950), SHA256 `6944a2843eea28dfd60ea1d15e8f3958f500f6fb105ed649b5d2ab48eac1402d`. Downloaded and rehashed against job upload digest; ZIP CRC check passed. Rehashed all seven files in gate3-inputs.sha256 and configuration against config.sha256; all match. Reparsed all 12 raw logs and independently recomputed every output from input-u32le.bin. No new simulator executions.
- Candidate `49e8f59dbfbf6fe35635fcfa6379d2a13b67da7f`, Accel-Sim `7ba54ded60c4ba0083410c37d22d719166acd6dc`, GPGPU-Sim `4195dd4f229cbf03f4f38c49139ae94d01d23f03`, zstd `f8745da6ff1ad1e7bab384bd1f9d742439278e99`. Applied diffs, hashes, versions and config archived; config SHA256 `22db9028ce5326ba07ddd7974c9aa996a358cdff395fecaa1ddee5f7f2307ebb`. Emscripten 4.0.23, GCC 13.3.0, Node 22.23.5, standard Ubuntu runner. See Gate 1/2 README for licensing/build provenance.
- To reproduce on this head: isolated research workflow, gate3 mode of build-preflight.sh, same pinned toolchain and sources. It generates the two PTX variants, uses exact-source ptxas metadata, builds native and WASM run-ptx, runs three fresh processes per case/backend, checks each output and collects the raw logs/config. No scheduled or paid runner.

## Controlled comparison

One block of 32 threads, two global 32-bit loads per thread and one contiguous store. The sole PTX source difference is the multiply literal 1 versus 32. Runtime stride argument is unused by the edited address expression and fixed to 1 in both cases; gap is 2048 elements. Input 3072 values (1..3072), oracle output[i] = input[i*stride] + input[2048+i*stride]. All launches use input device address 3221225472, output 3221237760 (both 128-byte aligned); identical allocation, upload and launch geometry. Both ptxas reports: 12 registers, zero stack/spills, no shared memory reported; PTX target sm_70, resource assembly sm_80, not SASS execution. The two load regions do not overlap. All 12 launches completed UID 1 with correct 32/32 results; three fresh native and three fresh Node WASM runs per case, identical reported counters within each case and across backends.

| Observed field | Contiguous | Strided | Interpretation |
|---|---:|---:|---|
| gpu_sim_cycle | 5560 | 5614 | Simulated core cycles; +54 (~0.97%) |
| Adapter event-loop ticks | 11521 | 11633 | Loop iterations, not GPU cycles |
| gpu_sim_insn | 576 | 576 | Reported dynamic simulated instruction count, not SASS |
| gpgpu_n_mem_read_global | 8 | 64 | Global-read mem_fetch injections, 8x |
| gpgpu_n_mem_write_global | 4 | 4 | Global-write / L1-writeback injections |
| L2_total_cache_accesses | 12 | 68 | Aggregate modeled L2 cache accesses |
| L2_total_cache_misses | 0 | 0 | MISS + SECTOR_MISS; upload-seeded |
| L2 GLOBAL_ACC_R HIT | 8 | 64 | Modeled global-read hits |
| L2 GLOBAL_ACC_W HIT | 4 | 4 | Modeled global-write hits |
| gpgpu_n_stall_shd_mem | 0 | 62 | Failed shader memory-stage checks; not warp-stall cycles |

The 32-byte sector footprint predicts 4 sectors for each contiguous load and 32 for each strided load, hence 8 vs 64; the 4 contiguous store sectors are unchanged. This is an analytic cross-check for this alignment/model, not a replacement counter or DRAM traffic count. 576 = 18 PTX instructions x 32 lanes, consistent with the reported field here. The small cycle delta is not a general speedup claim.

## Counter semantics and cache initialization

Pinned upstream source (and archived applied patch inspection): [shader.cc:5619–5665](https://github.com/accel-sim/gpgpu-sim_distribution/blob/4195dd4f229cbf03f4f38c49139ae94d01d23f03/src/gpgpu-sim/shader.cc#L5619-L5665) increments the global-read field on GLOBAL_ACC_R mem_fetch interconnect injection, and global-write for GLOBAL_ACC_W **and L1_WRBK_ACC**. Not lane loads, bytes, DRAM requests, or a hardware profiler's transaction metric. [shader.cc:3536–3551](https://github.com/accel-sim/gpgpu-sim_distribution/blob/4195dd4f229cbf03f4f38c49139ae94d01d23f03/src/gpgpu-sim/shader.cc#L3536-L3551) increments the memory stall field once when the memory-stage checks fail; aggregated across shader cores, not distinct stalled warps nor whole-device elapsed cycles. [gpu-sim.cc:1830–1858](https://github.com/accel-sim/gpgpu-sim_distribution/blob/4195dd4f229cbf03f4f38c49139ae94d01d23f03/src/gpgpu-sim/gpu-sim.cc#L1830-L1858) sums L2 subpartition stats; [gpu-cache.cc:1037–1069](https://github.com/accel-sim/gpgpu-sim_distribution/blob/4195dd4f229cbf03f4f38c49139ae94d01d23f03/src/gpgpu-sim/gpu-cache.cc#L1037-L1069) counts HIT, MISS, SECTOR_MISS, HIT_RESERVED as accesses and MISS/SECTOR_MISS as misses; pending hits and reservation fails separate. These fields are raw counts and not equivalent to hardware performance metrics. The archive's gpgpu-applied.diff does not alter these statistics paths.

Fresh processes are not cold L2: configuration explicitly enables -gpgpu_perf_sim_memcpy 1. Archived upload-cache-source.txt and upstream gpu-sim.cc:2531 onward show that memcpy feeds the performance model and walks 32-byte sectors into memory partitions; patched l2cache.cc handle_memcpy_to_gpu calls force_l2_tag_update. The archived patch widens addresses/counts without removing this tag-seeding behavior. Upload occurs before the one grid, and both variants access uploaded ranges. All 12 runs show zero L2 misses and pending hits, consistent with the upload-seeded state; no deliberate kernel warmup. Do not label this cold-cache execution. L1 flush enabled; L1 reuse and L2 retention across grids have not been tested. Core cycle/instruction fields are reset in gpu-sim.cc:init(); the scope of the shader/cache fields is aggregate since construction for this one fresh instance, not a proven per-launch reset contract. Reuse requires explicit delta/reset semantics. Host copy-back happens after print_stats. No validated cold-cache miss-rate, DRAM or per-warp stall metric; no NaN miss rates for unused banks in a learner-facing result.

## Sizes and remaining work

Runner recorded native binary 3,917,576 B (gzip 1,385,659 B); JS 169,817 B (gzip 38,612 B), WASM 3,718,666 B (gzip 817,697 B), JS+WASM compressed 856,309 B. Binary hashes are runner-recorded only; binaries not archived for independent rehashing. These are not incremental browser download or peak memory measurements. Node is not a browser Worker. WASM size_t is 4 bytes vs native 8; known narrowing warnings in CUDA runtime capacity API remain; exact small allocations worked, no general address or capacity claims.

Gate 3 supports a bounded, upload-seeded coalescing example with real model counters. To satisfy remaining #87 cache and deployment feasibility questions, use a controlled no-seed comparison (explicit separate configuration/hash, same geometry and oracle) if reviewer agrees, not an identical rerun; Gate 4 must exercise actual browser Worker initialization, transfer/download, repeated launches or explicit fresh instance policy, bounded scaling, wall time, memory measurement limits, cancellation and isolation. No hardware claims or shipped changes. This report is an analysis-only addition after the executed head; no probe/build changes and no need to rerun the identical experiment merely to regenerate evidence.

Implementation agent GPT-6.2; exact variant/effort unknown; independent review required.
