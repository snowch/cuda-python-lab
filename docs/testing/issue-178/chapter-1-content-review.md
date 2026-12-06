# Chapter 1 (CUDA foundations) — content quality review

Reviewed 6 December 2026. Application pin: `87be115ee626a38807b7f311d7104d217f546908`
(tree `9fc1a517739fdd534d32df17e471d51c8d66f4f3`). Criteria: the shared
[course design guide](../../course-design-guide.md), including
[clear wording and uncluttered UI](../../course-design-guide.md#headings-and-clear-wording),
[concept diagrams](../../course-design-guide.md#concept-diagrams), the simplicity,
concept-dependency, local-interaction and evidence-provenance gates.
The preceding [Lesson 2 review](lesson-2-wording-review.md) is on the same
application tree and is incorporated by reference, not repeated or relabelled.

**Verdict: strong conceptual sequence; changes recommended before declaring the
chapter content-quality review complete.** The core examples are technically
sound and execute correctly in the browser. New observations expose a native
exercise that selects a non-existent thread in the new starter, notebook prompts
that describe earlier launch/code states, premature answers, ambiguous first-use
terms and residual backtracking. These are content findings, not implementation.

## Learning path and prerequisite register

The learner knows Python functions, loops and array indices, not CUDA. The
chapter outline and previous/next links correctly progress from one write to
one thread per element to a loop per thread. The next chapter starts with
host/device transfer byte counts. The optional compiler lab is linked from
Lesson 1; its native notebook needs Lesson 2's global-index concept.

| Route | Concept taught / where first needed | Retain | Gap |
| --- | --- | --- | --- |
| Chapter overview | “Run your first GPU function and work out how its threads cover an array.” | Clear, short scope; 3 sequential lessons. | Could state the final outcome (use a loop when there are more elements than threads), but no extra overview diagram is needed. |
| 1. Write your first GPU value (`first-value`) | CPU/host, GPU/device, kernel/thread, arrays, `@cuda.jit`, `np.zeros`, `float32`, `cuda.to_device`, first-launch compilation/PTX/load, `kernel[1,1]`, `copy_to_host`. | Eight stages with explicit data copy, compile, load, launch, write, copy back and read; fixed code, editable full program and actual outputs. | Explain simulation as a model, fixed versus edited source, runtime and 32-bit floating point; avoid revealing experimental outcomes before prediction. |
| 2. One thread, one element (`vector-add`) | Block/grid; local and global thread numbers; `cuda.grid(1)`; bounds guard; logical versus physical SM placement. | Three aligned additions, direct selection, correct versus missing launch, optional zero marker. | [Detailed L2-W01–10 / L2-O01–06 findings](lesson-2-wording-review.md): first use, wording, controls near Run, concise comparison, optional materials and export. |
| 3. Let each thread do more work (`grid-stride`) | More elements than threads; starting index and stride; `cuda.gridDim.x` × `cuda.blockDim.x`; loop termination; optional repeated writes, race, separate counter and atomic add. | Nine elements/four threads; worked path 0,4,8; direct ownership selection; actual counter comparison. | Expose inputs, define new API before formula, distinguish whole-loop model vs current step, specify actions/evidence, correct native extension. |
| Optional compiler lab (`compiler`) | Wasm vs PTX, Numba/LLVM IR/NVPTX vs native MLIR/driver/machine code; first launch vs repeat and compiler cache. | Separate native and browser paths, real recorded compilation/load/reuse events and explicit timing caveat. | Browser and native examples are different kernels; clarify scope, comparison question and cache boundaries. |

## Lesson 1 — wording and teaching sequence

| ID / priority | Exact wording or state | Learner consequence | Proposed correction |
| --- | --- | --- | --- |
| C1-L1-01 / P1 | “NumPy makes the arrays. Numba compiles the kernel. GPGPU-Sim, a GPU simulator, executes it in your browser.” followed by CPU/GPU boxes | A novice may think the browser actually launches an NVIDIA GPU or the whole Python program runs on it. | “The browser runs host Python and simulates GPU instructions on your device's CPU. The walkthrough models the host/device system used by real CUDA.” Preserve the native/virtual distinction. |
| C1-L1-02 / P2 | “Python defines the kernel and host function before running main(). The @cuda.jit decorator marks the kernel for compilation. Follow the highlighted line through each stage.” | Novice may try to edit the walkthrough. The code remains the fixed 42 starter after edits to the editable program. | Say “This walkthrough shows the supplied starter (42). Use Previous/Next to follow it; edit Python source below.” Briefly identify import and host entry point without adding extra stages. |
| C1-L1-03 / P2 | “float32 stores each number in 32 bits”; “We could also allocate directly on the device.” | Type named but not explained; optional allocation detour unrelated to current exercise. | “float32 is a 32-bit floating-point number type; this creates [0.0].” Keep the reason for a host starting array: compare separate copies. Defer direct allocation to relevant transfer lesson. |
| C1-L1-04 / P2 | “On the first launch for these argument types … PTX, an intermediate GPU instruction format”; “The runtime makes the compiled kernel available … logical code transfer.” | Introduces runtime and argument-type compilation before explaining the terms. Could imply native GPU executes PTX directly or literal transfer of a code object. | Define Numba compiles for the type of array passed; PTX describes GPU instructions which the browser simulator executes; the runtime loads/prepares the code. Keep separate compile, load and launch steps. Mark diagram as conceptual, not observed runtime trace. |
| C1-L1-05 / P2 | “The argument points to the device allocation”; “main() prints a list made from result … the output label out refers here to the copied value.” | Pointer/allocation language is unnecessary; output label could suggest direct access to GPU array. | “The kernel receives the device array out, not out_host. It changes only out. copy_to_host() makes result, a new CPU array. print uses result.” Keep the output label explanation. |
| C1-L1-06 / P1 | “Find cuda.to_device(out_host). Run and check the Console for out = [42.0].” followed by prediction “What will each array contain …?” | Worked 42 result and exercise answer already supplied; the find action has no question. | Treat 42 as reproduction, ask which line copies the data and why. Before editing to 73, predict the output; before adding the second print, predict what stays unchanged. Keep the named editable line and indentation instruction. |
| C1-L1-07 / P1 | “Expected values for the third experiment” shows 73 and 0 immediately after the first run, and remains after optional input 5. “Understand your result” plus a second “What you have learnt.” | Gives away the answer before the third prediction; static expected values visibly compete with actual 42 or 5. Duplicates explanation. | Show current-run feedback beside Console. Reveal or collapse the fixed third comparison until the learner attempts it; keep it explicitly labelled if offered. End once with short takeaway “The kernel updates the device copy; copying back creates a separate CPU result.” Keep optional check as independently useful. |
| C1-L1-08 / P2 | “Starting program options” contains duplicate numbered 3 tasks (“Change the device value” / “Inspect the original host array”); task selection duplicates the visible list. “Keep both prints” in native extension. | Competing task navigation and assumed completed prior edits. | Rename optional starting points by action (or number consistently), give scoped preparation/undo and explicitly identify the completed final cell for the 5 experiment. |
| C1-L1-09 / P1 | Notebook task 4 “Predict for the starter case … kernel writes 42 … what if 73?” while supplied cell already writes 73 and asks to add a print. | Learner predicts different source from the one to run. | Generate prediction from each actual task start/target, not generic fixture. Ask the two printed values for the two-print edit. Use compact takeaway and label fixed examples. |

**Diagram recommendation:** keep the existing 8-step diagram. It already answers
“which array holds which value, and when did code become ready?” Do not add
another architecture overview or sacrifice compile/load/copy stages. The
selected What/Why and diagram should replace repeated text rather than coexist
with it. A short simulation-versus-native clarification is sufficient; no new
diagram warranted for pointer terminology.

## Lesson 2 — follow-up findings

All [previous findings L2-W01–10 and L2-O01–06](lesson-2-wording-review.md)
remain proposed at this pin. Highest-priority work: establish local/global
indices before labels, explain `1` in `cuda.grid(1)`, define or defer the
expanded coordinate formula, bring launch choices next to Run, and state the
comparison of `out[2]` precisely. Keep the requested visual CPU→grid→blocks→threads
and physical SM examples. Use the existing short ending; do not re-add a
generic hardware overview or jump forward to synchronization.

## Lesson 3 — wording and teaching sequence

| ID / priority | Exact wording or state | Learner consequence | Proposed correction |
| --- | --- | --- | --- |
| C1-L3-01 / P1 | “Lesson 2 gave each thread one element. Now each thread starts at cuda.grid(1) and repeats the loop, adding the stride”; “The grid stride is blocks × threads per block: cuda.gridDim.x * cuda.blockDim.x.” | Does not explain why a loop is needed or identify the new `gridDim.x` API before use. | “We have 9 elements but only 4 threads. Each thread begins at its global index; after writing one element it advances by 4, the total number of threads. cuda.gridDim.x counts blocks; cuda.blockDim.x counts threads in each block. n = 9 is the array length.” Define previous terms only as needed. |
| C1-L3-02 / P1 | “No visits yet” and “9 modeled visits in total”; map marks every array index ×1 and highlights path before walking. | One is the current worked step and the other is a whole-loop model; ×1 can be confused with the multiplication by 2. | Label as “Visits so far (selected thread)” versus “Predicted total visits per element, all threads”; use a readable visit count or tooltip/accessible name. Retain direct selection and no actual scheduling claims. |
| C1-L3-03 / P2 | Repeats “Block 0 × 2 … gives the first index, 0” on every step; “Current index 8 + 4 = 12” at Stop. | Extra prose obscures the simple loop; 12 isn't an accessed index. | Start: `first = 0, stride = 4`. Visit: “0 + 4 = 4; write 2 × 5 to out[4].” Stop: “Next index = 12. 12 ≥ 9, stop; no access.” Clarify loop limit and show relevant input beside the selected index. |
| C1-L3-04 / P1 | “Predict a thread's visited indices and output. Run multiplication and compare.” Actual prompt names thread 3 while model starts with thread 0; input values only in editor host code. | Which thread, which outputs, why compare? Learner may copy worked thread 0 or has to go hunting for inputs. | Tell learner: “Follow thread 0 with Next. Now predict thread 3's indices and doubled values; inputs are [1,2,3,4,5,6,7,8,9]. Run and compare out[3] and out[7].” Transfer from example rather than repeat it. State starter already prepared. |
| C1-L3-05 / P1 | “Prepare correct loop” ≈1090 CSS px above Run at 390; optional diagnosis controls even farther when disclosure opens. “Preparation changes Python, not the result.” | Required local comparison still backtracks; “result” could mean map, which updates. | Group choice, prediction, Run and Console next to editable program; say “Preparing changes Python and the predicted visit map; no new Console output until Run.” Retain explicit reversible preparation and current-case context. |
| C1-L3-06 / P1 | “Using the block width … Unordered writes … race”; “Count visits uses a separate kernel and zero-filled counters. An atomic increment adds one …”; “Predict the count at out[3], run, compare, then prepare the repaired version and run again.” | Concepts are accurate but names of concrete buttons and changed code/evidence are vague. Buttons reveal outcome; no clear input→counter relationship. | Optional: compare strides 2 and 4, named buttons **Count visits — stride 2/4**, explicitly launch count_visits instead of multiplication. Predict count at out[3], run, inspect 2, then stride 4, predict and inspect 1. Explain atomic increment means each concurrent addition is counted; counters start at 0. Do not execute racing multiplication to demonstrate correctness. |
| C1-L3-07 / P2 | “Optional · explore other configurations” plus “Other guided tasks” (two task 1 entries), “Compare the larger cases,” original walkthrough on 35 values. | Competing menus and older case pathway with unclear scope; risks needless jumps. | Consolidate optional alternatives under one heading by question, keep necessary switching/undo, explicitly label historical 35-element walkthrough. Repair numbering; keep 7-element no-overlap distinction. |
| C1-L3-08 / P2 | “Why the stride works” repeats the fixed starter path, then “Where the operation happens” repeats host/device from Lessons 1 and 2. | Reteaches nearby visual content; after a counter run static correct-starter text competes with the actual result. | “Each thread advances by the total launched thread count; the valid indices are covered once.” Qualify as correct-grid-stride takeaway, keep optional counter evidence local, remove redundant hardware locator. |
| C1-L3-09 / P1 confirmed | “In the GPU notebook, add if cuda.threadIdx.x == 3: below the kernel loop’s assignment … print(cuda.blockIdx.x, i).” | Nine-element starter has local numbers 0 and 1 only. Condition never true, so learner gets no diagnostic prints. This follows from the actual launch, not a native run. | Target the nine-element multiplication notebook cell and use `if first == 3:` inside the loop immediately after assignment, indent `print(i)` under it. Predict the two indices 3 and 7; label result/order as native-only. If retaining local-thread-3 version explicitly target a larger case with ≥4 threads per block. |
| C1-L3-10 / P1 | Notebook “Halve the block width” prompt says “With 16 threads total” but edit launches 8; reasoning task “incorrect stride” repeats 16-thread prompt while source uses 8, question asks stride 4. First nine-element task says “Run … Predict …”. | Prompt and actual program do not match; no clear prediction before running. | Generate task-specific prediction from target launch and stride, ask exact expected indices/counts before Run. Focus on one case at a time. Add a self-contained optional separate counter comparison if supported by checker, not an unrelated output objective. |

### Concept diagram opportunity — make repeated visits tangible

- Passage: “Now each thread starts at cuda.grid(1) and repeats the loop, adding
  the stride (distance to the next index).” The existing model's tiles are a
  good base but the path is mostly prose and full-loop outline.
- Question: Why does thread 0 write three non-adjacent elements and stop? How
  can four threads cover nine elements without duplicating writes?
- Show a compact path **0 → 4 → 8 → 12 (stop, ≥9)** (a labelled +4 between
  valid positions), in or beside the existing visit map. Label the input
  values 1,5,9 and outputs 2,10,18 in selected feedback; the out-of-range
  endpoint must not look like an accessed array tile. When optional overlap
  is enabled, show thread 1 path 1→3→5→7 and thread 3 path 3→5→7, with index
  3 shared and the separate count 2 versus 1 after repair. Do not imply
  ordering across threads or recorded hardware timing.
- Place the path immediately with the local stepper and map; replace repeated
  arithmetic/prose and overly dense count summary. If the existing selected
  highlights plus a short inline path and clearer labels answer the question,
  prefer that wording change over adding a second diagram or connector layer.
  Any new connector diagram needs the existing deterministic geometry gate.

## Compiler lab — optional content quality

| ID / priority | Exact wording or state | Learner consequence | Proposed correction |
| --- | --- | --- | --- |
| C1-C01 / P1 | “Follow the same Python kernel through the browser toolchain and a native NVIDIA GPU.” Browser uses one-thread kernel writing 42; native notebook uses add_bias over 1024 values. | Implies identical kernel/workload comparison across different programs. | “Compare how a Python kernel is prepared in the browser and on a native NVIDIA GPU. The browser repeats Lesson 1's kernel; the native notebook uses an array-add kernel from Lesson 2.” No cross-environment timing comparison. |
| C1-C02 / P1 | “Which operations need to happen twice? Both launches write the same value, 42. Predict what the program will print.” | Gives away printed value; output is printed once after two launches, not proof of both executions. | Predict which operations happen once and which repeat (compile, load, execute); identify two identical launch statements and one copy/print. Select **Run two launches** and compare **Observed operations** columns; the output is a correctness check, trace is evidence. |
| C1-C03 / P2 | “Choose Run again to compare a ready toolchain with the initial load.” Actual label “Run two launches”; toolchain may already be ready coming from Lesson 1. | Ambiguous action and unavailable cold comparison if toolchain already loaded. | Name actual button, distinguish whole-toolchain initialization from per-program compile cache, explain same-program repeat versus separate Run; use current runtime/load notice. Do not assert every fresh use has a cold toolchain or first execution is always slower. |
| C1-C04 / P2 | Native notebook asks whether `first_launch_ms` or `warm_median_ms` is larger; “signatures_before/after” and “warm” not yet defined for a beginner. | Unclear units/statistic and what a compiled signature means. | Describe first-launch wall interval vs middle of five repeat intervals in milliseconds; compiled signature = argument types of a compiled version. For bias 1/7/11 specify first input is 0, compare first_value and signature counts. Keep initialization/timing caveat and native preflight separate. |
| C1-C05 / P2 | Link from Lesson 1 to compiler, footer says “Return to Lesson 2”; native prerequisites are Lesson 2, browser is fine after Lesson 1. | Premature detour risks leaving the first lesson before its practice. | Label optional browser investigation; put it with relevant resources after core practice. Native portion clearly “After Lesson 2”; provide return links to appropriate lesson without forcing a jump or starting a runner. |

### Concept diagram opportunity — clarify host versus compiled kernel

- Passage: “Python + NumPy → Numba → LLVM IR → LLVM → PTX → GPGPU-Sim.”
  The linear path could imply the host Python/NumPy program itself is all
  compiled to PTX. Related native sequence is a useful visual comparison.
- Question: Which code is executed by the CPU/browser, what artifact enters
  the simulator, and which component executes the GPU instructions in each
  environment?
- Retain the two pipelines but split/label the host lane (`main()` + arrays
  executed by Pyodide on CPU, `kernel[1,1](out)` launch request) from the
  kernel code lane (`@cuda.jit` kernel→Numba→LLVM IR→LLVM NVPTX→PTX;
  GPGPU-Sim on CPU). Native counterpart: Numba-CUDA-MLIR→PTX→driver machine
  code→GPU. Show how the host launch uses the prepared kernel and copies
  the result; distinguish Wasm executable tools from PTX kernel code.
- Place at the existing pipeline, replace repetitive captions or comparison
  prose, retain explicit simulator/physical GPU and timing caveats. A clear
  “Host code runs here; only the kernel goes through the compiler” label
  may resolve the problem without added visual complexity; prefer that if
  sufficient.

## Verified evidence and boundaries

Ran the fresh Lesson 1 starter, changed 42→73, added original-array print,
and changed host start to 5. The Console printed respectively [42.0],
[73.0], [73.0]/[0.0], and [73.0]/[5.0]. The optional quiz correctly identified
the separate device array. Walked all eight stages and the Lesson 3 thread 0
start, 0,4,8 and stop at 12 (not accessed). Actual multiplication printed
[2,4,6,8,10,12,14,16,18]; stride-2 counter printed [1,1,2,2,2,2,2,2,2];
stride-4 counter printed nine ones. At index 3 the model identified global
threads 1 and 3 with stride 2. In the browser compiler lab, two runs both
printed [42.0] (one print after two launches); each trace showed compile,
PTX load, execute, compile reuse, execute. In this journey the toolchain
was already loaded. Observations were browser operations, not GPU cycles.

See [actual run records](chapter-1-observations.json) and [layout measurements](chapter-1-layout.log).
Observed fresh phone/tablet layouts at 390 and 820 CSS px in both themes;
no root overflow in the sampled states. L1 instructions start at y=2106,
Run y=3177 on 390px; L3 preparation y=2028, Run y=3118. L2 prior measurement
≈1070px; these are start-position distances, not measured human effort.
Representative captures: [L1 interpretation](screens/chapter1-l1-interpretation.jpg),
[L3 practical controls](screens/chapter1-l3-controls.jpg),
[L3 stop](screens/chapter1-l3-stop.jpg),
[compiler operations](screens/chapter1-compiler-observed.jpg).
The [L2 evidence](lesson-2-wording-review.md#evidence-from-actual-browser-runs)
was obtained in the preceding review on this identical tree and is not a
new rerun. Downloaded and read Lesson 1, Lesson 3 and compiler notebooks;
did not execute native cells. Opened relevant optional disclosures and
inspected their instruction sequences. Did not re-run legacy large/short
cases, every error/recovery or recording state, 320/1440 full responsive
matrix, or accessibility/hardware/independent learner gates; use previous
accepted audit evidence for unchanged paths and test revised paths when
implementing.

## Prioritised next work

1. Correct actionable content defects (L3 native extension, per-task
   notebook predictions, compiler comparison premise).
2. Apply the sentence-level wording/prerequisite corrections to all three
   lessons and compiler, keeping the existing minimal examples.
3. Bring experiment controls, prediction, Run and comparison together across
   the chapter; remove duplicate feedback, early answers and redundant
   overview diagrams, preserve recovery and independent exploration.
4. Improve the existing visit/path and compiler visuals only where the
   specific question demands it. Test the learner path again (including
   exact output, direct selection, notebook prompts, undo, stale results,
   focus/scroll, geometry and both themes/four widths).
5. Reuse the existing “Try a new launch on paper” question as a short
   chapter-level transfer check: 3 blocks × 4 threads, 17 elements, start
   at global index 5, predict the visits and explain why a block-width stride
   is wrong. Keep its answer behind a reveal. This tests the generalised
   concept rather than asking learners to repeat the worked 9-element case.
   No new larger mandatory runnable exercise is needed; completion is not
   evidence of independent mastery.

No application code changed in this review. Findings are follow-ups to
[#178](https://github.com/snowch/cuda-python-lab/issues/178), not closure
of the course-wide audit.
