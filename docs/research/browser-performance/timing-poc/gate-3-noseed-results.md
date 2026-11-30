# Gate 3 follow-up: upload-seeding disabled (#87)

## Disposition

The same editable-PTX timing fixture yields repeatable L2 miss counts when upload-induced L2 seeding is disabled. Native-host and Node WebAssembly agree exactly for the tested cases. This supports optional model-specific cache/coalescing instruction, not a hardware accuracy or browser feasibility claim. Gate 4 remains open; no production integration.

## Provenance and verification

- Executed PR #101 head `0f2052a7f71734db99b4aeb3c8e78e26bb5c140f`, pinned main `c978ddfaabe9535cb5ab9080d79d7f2addf08725`, checkout `58fccdbe499971e0330821a2b6535b04fb301c4e`, as recorded in course-checkout.txt. [Research CI](https://github.com/snowch/cuda-python-lab/actions/runs/46384507610) and [ordinary CI](https://github.com/snowch/cuda-python-lab/actions/runs/46384507623) passed for that head.
- [No-seed raw artifact 15359964053](https://github.com/snowch/cuda-python-lab/actions/runs/46384507610/artifacts/15359964053), SHA256 `32533144f8892d93a8d297a575984701a633d184d48b0ca274661adab43bfcd1`. [Accepted seeded comparator artifact 15353124160](https://github.com/snowch/cuda-python-lab/actions/runs/46368815490/artifacts/15353124160), SHA256 `b7518215a66ddaf78f74e3dd9f46a250d6dadf00442c7aeb307fce1bdc587850`, head `a132dd0713a40a91f2c251560710118749d46fc5`. Both ZIP SHA256 values match GitHub artifact metadata and both CRC checks passed. Artifacts expire 14 December 2026; preserve links/digests here, do not assume permanent download.
- C rehashed seven fixture files and both configurations, parsed the 12 no-seed raw logs, and independently recomputed 384 output values from the archived little-endian input. Confirmed byte-identical source pins, probe/Node wrapper/evidence parser, generated PTX, input, resource metadata, applied Accel/GPGPU/Gate 3 diffs and patch manifest across both archives. Original patch files themselves are not archived; the applied diffs are. [Independent D verification](https://github.com/snowch/cuda-python-lab/pull/101#issuecomment-7273996859) separately verified the same evidence. No additional simulator execution by C or D in the evidence-analysis turns.
- Candidate `49e8f59dbfbf6fe35635fcfa6379d2a13b67da7f`, Accel-Sim `7ba54ded60c4ba0083410c37d22d719166acd6dc`, GPGPU-Sim `4195dd4f229cbf03f4f38c49139ae94d01d23f03`, zstd `f8745da6ff1ad1e7bab384bd1f9d742439278e99`; Emscripten 4.0.23, GCC 13.3.0, Node 22.23.5, standard Ubuntu runner. See [Gate 3](gate-3-results.md) and [README](README.md) for counter source links, build and licensing provenance.
- Seeded config SHA256 `22db9028ce5326ba07ddd7974c9aa996a358cdff395fecaa1ddee5f7f2307ebb`; no-seed config SHA256 `c948b38eef775f79c89b787540d5086846ca08fb4643539da2b7591e83921728`. The archived seeded config is byte-identical to the accepted comparator. A single byte change of `-gpgpu_perf_sim_memcpy 1` to `-gpgpu_perf_sim_memcpy 0` produces the new config exactly. The archived upload-cache-source.txt documents the option gating perf_memcpy_to_gpu, which seeds L2 tags. Disabling it does not remove the functional data upload. L1 flush remains enabled; no deliberate kernel warmup.
- Reproduce via the isolated research workflow and gate3-noseed mode of build-preflight.sh at the executed head, not the normal course pipeline. The workflow archives raw logs, inputs, config diff and hashes, and checks completion, limits and oracle. No deliberate repeat necessary for this report.

## Controlled results

Each configuration uses three fresh native processes and three fresh Node WASM instances per pattern; one grid per process, UID 1, 32/32 correct outputs per launch. One block of 32 threads, two global u32 loads and one contiguous store per thread, 128-byte aligned input/output, fixed launch geometry and allocation, identical ptxas resource metadata (12 registers). The PTX variants differ only by multiply literal 1 versus 32. Input 3072 values; output[i] = input[i*stride] + input[2048+i*stride]. Exact native/Node parity and repeatability across each pattern in the no-seed run; seeded comparator is historical accepted evidence.

| Raw field | Seeded contiguous | Seeded strided | No-seed contiguous | No-seed strided |
|---|---:|---:|---:|---:|
| gpu_sim_cycle | 5560 | 5614 | 5804 | 5856 |
| Adapter event-loop ticks | 11521 | 11633 | 12026 | 12134 |
| gpu_sim_insn | 576 | 576 | 576 | 576 |
| gpgpu_n_mem_read_global | 8 | 64 | 8 | 64 |
| gpgpu_n_mem_write_global | 4 | 4 | 4 | 4 |
| L2_total_cache_accesses | 12 | 68 | 12 | 68 |
| L2_total_cache_misses | 0 | 0 | 12 | 68 |
| gpgpu_n_stall_shd_mem | 0 | 62 | 0 | 62 |

The no-seed case has 100% counted L2 misses in both patterns (12/12 and 68/68). It still exhibits 8x more read injections for strided accesses; no-seed adds 244 and 242 simulated core cycles to the respective seeded cases, and strided minus contiguous is 52 cycles rather than 54. The fixed 5000-cycle CTA launch delay dominates these whole-model elapsed cycles. Neither the deltas nor the miss ratios establish a general cold-cache workload or hardware speedup. Memory requests are not DRAM traffic.

Counter semantics are unchanged from [Gate 3](gate-3-results.md#counter-semantics-and-cache-initialization): cycles are simulated core cycles, ticks are adapter event iterations, instructions are reported dynamic simulated counts, global-read counts are GLOBAL_ACC_R mem_fetch injections, writes also include L1_WRBK_ACC; L2 accesses aggregate subpartitions and misses include MISS + SECTOR_MISS; memory-stage stalls count failed shader checks, not unique warps or device stall cycles. Fresh-process aggregation is not a proven multi-launch reset contract. No native physical GPU or per-warp timing evidence.

## Remaining gates

Runner recorded JS 169817 B (gzip 38612 B) and WASM 3718666 B (gzip 817696 B), total gzip 856308 B; binaries are not archived for rehashing. This is not measured browser download, initialization, warm execution or memory consumption. Node is not a browser Worker. WASM size_t narrowing remains a known limit; no broad address/capacity claim. Gate 4 needs an actual browser Worker with bounded workloads, host wall-time and memory measurement methodology, cancellation/restart/isolation and evidence-based fallback budgets. Explicit fresh-instance policy until multi-grid semantics are validated. Keep #87 open. No production or other repository changes, no paid runner, no scheduled research CI.

Implementation agent GPT-6.2, exact variant/effort unknown. This report is a documentation-only addition after the executed head; no change to probe, build, fixture or config; no manually repeated seeded/no-seed trial. Current-head review/CI still required.
