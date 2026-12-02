# AI kernel foundations — staged batch 6 (#149)

Pinned accepted main: `88ebaab922a25855b9d1aced87ceb20f3ebd17f8` (PR146 merged). Five related chapters in a single isolated branch; **source authored; first actual execution stopped at MMA launch; corrected source requires authorized re-execution; not deployed**. All changes confined to this directory. No shared course runner, package, CI, shell or storage change. The genuine existing browser editor and WASM harness are reused for execution; models are calculations, not a second executor. #148 production integration of prior batch is A's work; this staging has no dependency on its merge.

## Integration manifest and first-use review

| Proposed route | Prerequisites to reconcile with active course slugs | First worked example, guided change, independent challenge | Evidence boundary |
|---|---|---|---|
| mma | matmul, mixed-precision, primitives | D=A×B+C; nonzero C; step one k contribution; change C[0,0]; new rectangular matrices | abstract tile, scalar functional reference; no real lane layout or tensor instruction claim |
| gemm | matmul, mma, cache-reuse, roofline, benchmark | naive output vs guarded adjacent pair; compare odd/even N; awkward M=3 K=5 N=5 | calculated source-level reads and algorithmic FLOPs; browser functional only; optional native padded shared-memory comparison |
| attention | softmax, mma, gemm, mixed-precision | Q/K/V, causal position, max shift; rescale sum and numerator across two tiles; omit only numerator rescale; different V width, all-masked row, partial tile | calculated tile, scalar per-key online reference, no FlashAttention/fusion claim |
| kv-cache | attention, cache-reuse, mixed-precision | prefill/decode, GQA group, append and capacity; change stored length; held-out 6 Q/3 KV heads | logical payload bytes, ideal reads, scalar cached attention vs unpadded CPU recomputation; no allocator/DRAM bandwidth claim |
| routing | stable-compaction, scan, gemm | counts, exclusive starts, stable rank, scatter; change last assignment; skewed held-out with empty expert | three separate functional launches, no hardware scaling or race claim |

Each chapter exports title, prerequisite, concise explanation, scenarios, four fixtures, complete program and independent expected results. chapters.mjs exports registry, cases, exact source/oracle, blankProgram and local model component. A must integrate using existing lesson shell only after D accepts this batch and #148 publication is verified. Resolve prerequisite slugs against actual active catalog; do not expose routes before production integration. Keep short prediction before worked example and exact editor/Run/Console guidance, local model with one Previous/Next/Reset sequence, keyboard/direct touch case buttons, full editable source, hidden default independent solution and unchanged fixed host. Use existing case-specific draft, safe admission, results, export, save/undo/recovery/offline; no new storage scheme. In particular host dimensions/assignment arrays must be fixed or explicitly validated before execution; unrestricted learner edits are not automatically safe. Limit source admissions for routing to unique slot writes; no unsafe scatter variant or spin barrier. Negative cases are intentionally bounded, not passing oracle results.

Read AGENTS.md, shared design guide, accepted performance batch manifest and prior exact-source harness. Definitions before tasks: shape and tile, reuse and requested loads, stable score shift and invalid-row policy, head grouping/logical payload, exclusive start and original token rank. No connector diagrams; compact coordinate-labeled matrix tables for MMA with marked selected operands and a text equation, plus two-column text summaries and 44px model controls. Attention and KV sizing conceptual cases are explicitly distinct from the differently dimensioned CUDA fixtures. Compare rendered staged component and actual integrated Lesson 1 separately. External design/learning skill not verified accessible in connector authoring environment; direct design and learning-path source review performed. Browser screenshots, keyboard/touch, widths 320/390/820/1440 both themes, target/overflow and integrated Lesson 1 verification remain gates, not claimed. Native script is optional, unexecuted; use supported GPU with Numba CUDA and optional Torch baseline, explicit FP32 accumulation, padding, barriers outside output guards, matching useful shape, correctness first, 5 warmups, 20 event samples, environment metadata and raw distributions. Library phase separate; no performance conclusion from this script until actual native evidence. No repeated unsupported half/warp probes and no speculative MMA API call.

## Preflight numerical ledger

Computed separately in connector JS from fixture literal formulas (ordinary CPU calculations, **not executed kernel outputs or tests**). Every launch has eight threads per block; routing has three separate launches (count_experts, prefix, scatter), counts and starts each shape [4] int32, output shape shown. The browser harness now requires actual version-1 launch report run identity, ordinal, kernel name, grid, block and total threads for every case. Missing evidence fails and stops; no inferred launch metadata can substitute. Attention appends a 0/1 validity field per row; all-masked output explicitly zero. Floating outputs rounded to float32 storage; compare complete arrays at absolute + relative tolerance 2e-5 each, shapes/dtypes and run/source identity. For routing output, counts, starts and permutation are exact integers. The model test and browser driver independently check the same contracts; the negative expected observed column describes deliberate safe wrong output, not an accepted oracle match.

| Fixture | Output shape, dtype; blocks × 8 threads | Full CPU oracle | Expected safe negative output |
|---|---|---|---|
| mma/worked | [2,2] float32; 1 × 8 | `[[19,2],[8,-8]]` | same |
| mma/guided | [2,2] float32; 1 × 8 | `[[22,2],[8,-8]]` | same |
| mma/wrong-c | [2,2] float32; 1 × 8 | `[[19,2],[8,-8]]` | `[[14,1],[6,-5]]` |
| mma/held-out | [3,3] float32; 2 × 8 | `[[0,4,-2],[8,9,1],[16,0,9]]` | same |
| gemm/naive | [2,3] float32; 1 × 8 | `[[8,8,8],[0,-2,-4]]` | same |
| gemm/paired | [2,3] float32; 1 × 8 | `[[8,8,8],[0,-2,-4]]` | same |
| gemm/wrong-store | [2,3] float32; 1 × 8 | `[[8,8,8],[0,-2,-4]]` | `[[8,-9999,8],[0,-9999,-4]]` |
| gemm/held-out | [3,5] float32; 2 × 8 | `[[3,10,10,-4,-4],[-4,-4,-4,10,10],[4,-3,-3,4,4]]` | same |
| attention/worked | [2,3] float32; 1 × 8 | `[[7.291158676147461,4.032593250274658,1],[0,0,0]]` | same |
| attention/wrong-rescale | [2,3] float32; 1 × 8 | `[[7.291158676147461,4.032593250274658,1],[0,0,0]]` | `[[11.813126564025879,3.3751790523529053,1],[0,0,0]]` |
| attention/extreme | [2,3] float32; 1 × 8 | `[[7,-2,1],[0,0,0]]` | same |
| attention/held-out | [3,4] float32; 2 × 8 | `[[5.126949787139893,0.6594690084457397,0.0731048658490181,1],[-1.6423912048339844,3.76159405708313,0.35760876536369324,1],[0,0,0,0]]` | same |
| kv-cache/worked | [4,1] float32; 1 × 8 | `[[0.23840583860874176],[1],[5.761594295501709],[4.238405704498291]]` | same |
| kv-cache/append | [4,1] float32; 1 × 8 | `[[0.2981258034706116],[2],[5.855629920959473],[6.891776084899902]]` | same |
| kv-cache/wrong-head | [4,1] float32; 1 × 8 | `[[0.23840583860874176],[1],[5.761594295501709],[4.238405704498291]]` | `[[0.23840583860874176],[5],[1.7615941762924194],[4.238405704498291]]` |
| kv-cache/held-out | [6,4] float32; 3 × 8 | `[[1.6921271085739136,0.6921271085739136,-0.30787286162376404,-1.3078728914260864],[2,1,0,-1],[5.569899082183838,4.569899082183838,3.569899082183838,2.569899082183838],[6.430100917816162,5.430100917816162,4.430100917816162,3.430100917816162],[10,9,8,7],[10.307872772216797,9.307872772216797,8.307872772216797,7.307872772216797]]` | same |
| routing/worked | [5] int32; [1,1,1] × 8 | `{"out":[1,3,0,2,4],"counts":[2,0,3,0],"starts":[0,2,2,5]}` | same |
| routing/guided | [5] int32; [1,1,1] × 8 | `{"out":[1,3,4,0,2],"counts":[2,1,2,0],"starts":[0,2,3,5]}` | same |
| routing/wrong-order | [5] int32; [1,1,1] × 8 | `{"out":[1,3,0,2,4],"counts":[2,0,3,0],"starts":[0,2,2,5]}` | `{"out":[0,1,2,3,4],"counts":[2,0,3,0],"starts":[0,2,2,5]}` |
| routing/held-out | [7] int32; [1,1,1] × 8 | `{"out":[2,4,0,1,3,5,6],"counts":[1,0,1,5],"starts":[0,1,1,2]}` | same |

MMA/GEMM CPU equation: dot product across K plus supplied C (zero in GEMM). Independent attention oracle materializes all valid scores, subtracts maximum once, computes normalized weighted V; kernel instead incrementally rescales one key at a time. Wrong-rescale negative denominator is exp(-3)+exp(-2)+1, numerator incorrectly retains old weights. KV oracle uses unpadded per-head K/V sequences, not flattened padded addresses; head mapping floor(h/(H/G)). Routing oracle groups original token IDs by expert, preserving order, then flattens; counts and exclusive starts computed independently. Source-level counts ignore transactions/cache/compiler, not actual hardware counters. Capture PTX on exact current result when available; float32 storage is not evidence of FP32 intermediate instructions. No measured timing, native GPU, physical occupancy or learner effectiveness claim.

## First execution and targeted correction (2 December 2026)

[A execution report](https://github.com/snowch/cuda-python-lab/pull/151#issuecomment-7358662632) on exact head `efdfdc754065eb1e5c6319f7064b7a6a0d21f291`: model 6/6, syntax and build passed, first actual MMA launch failed with GPGPU-Sim could not launch this kernel. [Raw immutable artifacts](https://github.com/snowch/cuda-python-lab/tree/f6390d53a706e9bca5c1d42dc3418f9a33da3130/docs/testing/issue-149/execution). Zero successful functional runs, 19 unattempted; UI not run. The old harness asserted success before capturing the stored PTX. Root cause is not proven. The pinned bridge expands a 2D device array to nine argument slots (two ownership fields, element count, item size, data address, two shape and two stride entries). MMA's old four matrices plus three scalars consumed 39 slots. The corrected kernel copies C into the device output buffer, reads its own initial cell and writes it back after accumulation: three 2D arrays plus three scalars = 30 slots, the same argument footprint as the accepted core matmul. No shared runtime change. This is a plausible reduction of launch complexity, not a confirmed simulator capacity limit. The full reference, shapes, launch geometry, wrong-C case and model remain unchanged. A blank body now returns C, not sentinels; the independent full oracle distinguishes this for every supplied case. The host C is unchanged. Regression asserts the new signature and blank mismatch.

The browser driver now records actual available PTX and launch report *before* asserting successful execution. Missing actual launch evidence still fails the successful case. Do not infer metadata for failed runs. Other chapters unchanged, and their actual compatibility remains unknown; stop on a new unexpected failure. D must independently authorize the revised exact head before any further execution. Reuse the already indexed original failure rather than rerunning the failed old head. No native run or previous-batch repeats.

## One bounded execution-only handoff (pending D source preflight)

Use a separate isolated checkout pinned to the exact reviewed head, existing dependencies/browser; no edits to production or existing staged directories, no native run, new paid runners or workflow. E has no accessible repository checkout in this runtime. Set fresh nonexistent external evidence paths, preserve full logs and first failure, stop on unexpected failures. No previous batch reruns. D to authorize once after preflight, A or permitted executor to run only after resources clear. These commands are authored but not executed.

```sh
set -eu
test "$(git rev-parse HEAD)" = "$EXPECTED_HEAD"
p=docs/curriculum-expansion/ai-kernel-batch-6
sha256sum "$p"/*.mjs "$p"/native-gemm.py "$p"/README.md
node --version
python --version
for f in "$p"/*.mjs; do node --check "$f"; done
python -c 'import pathlib,sys; p=pathlib.Path(sys.argv[1]); compile(p.read_text(),str(p),"exec")' "$p/native-gemm.py"
node --test "$p/model.test.mjs"
npm run build
E149_EVIDENCE="$E149_EVIDENCE" node --test "$p/browser.test.mjs"
E149_UI="$E149_UI" node --test "$p/model-ui.test.mjs"
```

Retain build release manifest, exact source SHA and submitted export hashes, actual fresh unique run IDs/case/status/full Console arrays and launch metadata, stored PTX and visible PTX where available, model tests and 40 responsive viewport/theme journeys plus held-out and guided cases, including MMA worked k=0 coordinate selection and 5→7 accumulator, and attention correct versus wrong numerator/output comparisons, target geometry and screenshots. Inspect screenshots at phone and wider sizes, confirm keyboard/touch path; retain versions, exit status and SHA256 ledger. Check native Python syntax only; no actual native compilation or execution asserted. Ordinary CI does not run isolated staged tests. E reconciles actual evidence, posts current-head READY_FOR_REVIEW only once staged acceptance satisfied; D independently reviews and SHA-guards merge. Production integration and live verification are separate. GPT-6.2 variant/effort unknown.
