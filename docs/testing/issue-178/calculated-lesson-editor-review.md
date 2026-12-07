# Should the 13 calculation-only lessons have an editor?

Reviewed main 7ea83ad (#188). All 13 canonical routes were opened at 390 CSS px
in Chromium and checked against their lesson catalog and scenario definitions.
Each currently has no editor; the case selector changes an authored calculation,
not an editable Python program. Case counts below are from the rendered pages.
The [review prototypes](calculated-lesson-editor-prototypes.py) exercise six
proposed examples on ordinary Python 3. They are review evidence, **not a
production implementation or evidence of native GPU execution**.

## Decision rule

Assume learners can already read Python. An editor is worthwhile when a learner
can change an input, algorithm or representation and examine the resulting
computation to understand a GPU-related concept. It should replace, rather than
duplicate, a preset calculation dashboard. Do not add an editor purely for
typing arithmetic that a fixed relationship or brief calculation teaches more
clearly. For unavailable hardware capabilities, distinguish a functional CPU
reference, actual single-device CUDA computation, a hypothetical cost model, and
native hardware observation. An editor must never turn the latter into a false
claim of GPU timing or execution.

## Recommended core editor experiments (six lessons)

| Lesson and current cases | Proposed learning question and direct edit | Evidence to inspect | Execution boundary |
|---|---|---|---|
| 44 Prefill versus decode (5) | How do prompt length and single-token decode change the count of query/key pairs and KV storage? Change prompt length from 4 to 8. | Prefill pairs 40 → 144, decode pairs 20 → 36; stored KV before decode 64 → 128 B (80 → 144 B after the next token). | Run a short Python reference counting logical pairs and storage; not measured traffic, latency or throughput. Retain complete accounting assumptions and omit-cost caveats. |
| 46 Inference configuration (5) | Does coarse quantisation still meet the error target? Run the scalar projection with scales .125 and .5. Change the capacity to 63 B. | Fine result [2.875, -3.625], 64 B, zero error; coarse [3, -3.5], 64 B, error .125. At 63 B neither fits. | Prefer real scalar CUDA dot products using reconstructed inputs, verifying the existing runner accepts them. CPU arithmetic prototype verified. Hypothetical quantised storage, no claimed INT8 backend. |
| 48 Jetson power (4) | Why must uneven sample intervals be weighted by duration? Change samples [(0,4),(2,8),(4,4)] to [(0,4),(1,8),(4,8)], keeping 12 completed items. | Energy 24 → 30 J; throughput remains 3 items/s; energy/item 2 → 2.5 J. | CPU log-analysis program over explicitly hypothetical samples. Later use native telemetry; no simulated module power or clock observation. |
| 51 Distributed partition (6) | Why do local row outputs concatenate while tensor partial outputs sum? Run with two logical ranks, then four. | Row ownership [0,1,2]/[3,4] → [0,1]/[2]/[3]/[4]; reconstructed matrix remains [[14,20],[20,29],[26,38],[32,47],[38,56]]. A subsequent tensor edit changes the reconstruction operation. | Prefer genuine single-GPU arithmetic replaying rank-local problems sequentially, not physical distributed execution. CPU prototype verifies both data and tensor partition. Keep worked tensor/pipeline relationships visible. |
| 53 Ring all-reduce (6) | Why do we sum during reduce-scatter but copy completed chunks during all-gather? Follow two logical ranks, then four; alter one rank's input and predict every rank's final sum. | Two ranks output [6,8,10,12] at each rank, 16 sent B/rank; four ranks output [28,32,36,40], 24 sent B/rank. Compare with independent elementwise sum. | Actual CPU computation of logical messages with step snapshots. No NCCL, physical transfers, deadlock testing or timing. |
| 54 Distributed scaling (6) | Does additional parallelism help when memory, serial work and a straggler are considered? Compare 1, 2 and 4 ranks, then change the final-rank slowdown to 3 and memory limit to 26 B. | For the stated 8-work-unit model: 18, 14, 10 µs / 48, 32, 24 B. Four ranks with slowdown 3 yield 18 µs, 24 B, feasible. | Editable Python design calculation over declared hypothetical costs; no GPU benchmark. Keep baseline feasibility, speedup and strong/weak scaling boundaries explicit. |

## Keep seven lessons without a browser editor for now

| Lesson and current cases | Why an editor would be learner tax or misleading | Better practical route |
|---|---|---|
| 32 Fair speedup (4) | The important skill is defining fair timing boundaries and checking correctness, not calculating two medians in Python. Browser simulator timings cannot measure native CUDA speedup. | Use the existing downloadable native-measure.py; compare actual event and synchronized host samples on matched work. Keep the fixed teaching sample. |
| 40 Atomicity versus publication (4) | Serial Python loads/stores cannot demonstrate the CUDA C++ release/acquire rule or which outcomes are permitted. Repeated observations cannot prove publication. | Show actual CUDA C++ pseudocode or a small native example only after model/target support is established, with the memory-model guarantees remaining primary. |
| 42 Graph replay (6) | Computing setup + repetitions × replay is simple arithmetic. It is not evidence of actual graph replay or launch overhead. | Fixed break-even picture, then a native graph API comparison if supported. |
| 47 Integrated GPU memory (4) | Repeating an ordinary copy example does not establish shared DRAM, mapped access, coherence or synchronization on Jetson. Python allocation does not reproduce these distinctions. | Use the native Jetson verification kit and a device-supported mapped-vs-explicit memory example, with synchronization and actual allocation/copy evidence. |
| 49 Small edge inference (4) | The current two-value quantised dot product and hypothetical storage budget repeat lesson 46's experiment. Another editor repeating the same computation adds little. | Evolve into an actual end-to-end native edge pipeline: preprocessing, inference, postprocessing, buffer lifetimes, reference accuracy; verify memory and timing boundaries. Keep its current capacity model until this can be done. |
| 50 Embedded capstone (3) | Ranking supplied candidate rows repeats the two-constraint inference exercise. The added goal is choosing and falsifying a real embedded design. | Use evidence from the native exercise in 49 plus power/accuracy measurements; assess the proposed design and falsification plan, not a fabricated timing result. |
| 52 Transfer topology (5) | Computing startup + bytes/bandwidth is simple and cannot discover topology, peer access or real transport costs. | Fixed directed route plus native discovery and matched peer/staged transfer investigation on a compatible system. |

## Implementation boundary

The current browser runner can finish plain Python without a CUDA launch, but
its worker prepares the CUDA compiler and functional simulator as well. Using
it unchanged for CPU-only calculations would load an unnecessary toolchain.
A lightweight Pyodide-only execution path may be justified for four CPU
examples, reusing the existing editor, saved learner work, cancellation, console
and offline lifecycle rather than adding a second UI. Verify the scalar CUDA
examples (46 and 51) with the real runner before promoting them. Do not use
a CUDA kernel solely to give a CPU calculation an artificial GPU label.

Keep one fixed worked example followed by one editable experiment and a clearly
named comparison in Console. Do not retain redundant model-case switches,
preset preparation buttons, mandatory answer gates and multiple copies of the
same calculation. Preserve useful independent tasks, exact per-case notes,
recovery, interpretation and the distinction between worked and independent
answers. For lessons with established checked challenges, plan migration of
saved case identity and notes before removing controls. Native downloads and
hardware limitations remain visible where relevant.

## Verification

The 13 editor-free routes and their case counts were confirmed in the built
course. All Python prototype assertions passed in CPython. The prototypes are
deliberately plain CPU references to test the arithmetic and teaching value;
Pyodide/browser compatibility of the new examples, actual CUDA variants,
offline packaging, native Jetson/Multi-GPU execution and new layout journeys
are not claimed. The initial review preceded the implementation below.


## Implementation

The six recommended canonical routes now show a fixed worked relationship,
two concise direct-edit instructions, one complete Python editor, prediction,
Run and Console. Four run Python on the CPU (prompt accounting, power,
ring, scaling). Two run real scalar CUDA arithmetic using GPGPU-Sim
(projection accuracy and sequential rank-local matrix products). The
CPU worker loads Pyodide without initialising the compiler or simulator,
and shares the normal runner lifecycle with CUDA experiments.

All original model case indices and note IDs remain unchanged. The new
source/result/prediction uses an appended editor-experiment identity.
The link at the end of each promoted lesson opens the old calculation
and checked independent problems without changing that editor or its notes.
The existing editor tools, restore/undo, learner-work export, notebook
download, completion and recovery mechanisms are retained. CPU notebooks
contain standard Python without GPU setup. CUDA notebooks keep the exact
open program and native preflight; actual native execution is unverified.

All 15 starter and prescribed direct-edit browser runs passed, including
sequential CUDA launches for the projection and rank-local matrix products,
and the CPU→CUDA→CPU runtime transition. Saved code and notes, prior
calculation notes, restore/undo and exact exports passed. The 48
viewport/theme journeys (320, 390, 820 and 1440 CSS px, both themes)
passed without root overflow; actual phone and tablet task, source and
worked-example screenshots were inspected. The new experiments do not
claim physical timing, multi-GPU execution, INT8 hardware execution,
native Jetson measurement or learner evaluation.

A rendered inventory of all 54 canonical routes corrects the earlier
count based solely on the catalog's conceptual flag: Lesson 2 (first
launch) runs a fixed program without an editor, deliberately preserving
the warm-up comparison. There are now 46 editable lessons, one
fixed-program runnable lesson and seven calculation-only lessons.

The downloaded offline release also executed all six starter programs
after reload with networking disabled. Original inference, Jetson and
distributed calculation-case note/export tests passed on the retained
investigation routes, as did runner lifecycle tests.
