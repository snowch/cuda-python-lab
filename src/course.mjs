import {alternatingValues,groupedValues} from "./divergence-model.mjs";
import {transposePrediction} from "./coalescing-model.mjs";

const range = (length) => Array.from({ length }, (_, i) => i);
const ceil = (n, width) => Math.ceil(n / width);
const buffer = (values, shape = [values.length], dtype = "float32") => ({ values, shape, dtype });
const zeros = (shape, dtype) => buffer(Array(shape.reduce((a, b) => a * b, 1)).fill(0), shape, dtype);
const fixture = (buffers, output, args, scalars, blocks, threads, expected) => ({
  buffers, output, args, scalars, blocks, threads, expected,
});
const caseOf = (id, label, data) => ({ id, label, ...data });
const stride = (size, width) => {
  const values = range(size).map((i) => i + 1);
  return fixture({ values: buffer(values), out: zeros([size]) }, "out",
    ["values", "out", "n"], { n: size }, [2], [width], values.map((v) => v * 2));
};
const affine = (size) => {
  const x = range(size).map((i) => i / 2);
  const y = x.map((v) => 1 - v);
  const alpha = 2.5;
  return { ...fixture({ x: buffer(x), y: buffer(y), out: zeros([size]) }, "out",
    ["x", "y", "out", "n", "alpha"], { n: size, alpha }, [ceil(size, 32)], [32],
    x.map((v, i) => alpha * v + y[i])), allocateOutput: true };
};
const transpose = (rows, cols, tileX, tileY) => {
  const values = range(rows * cols).map((i) => i + 1);
  return fixture({ values: buffer(values, [rows, cols]), out: zeros([cols, rows]) }, "out",
    ["values", "out", "rows", "cols"], { rows, cols },
    [ceil(cols, tileX), ceil(rows, tileY)], [tileX, tileY],
    range(rows * cols).map((i) => values[(i % rows) * cols + Math.floor(i / rows)]));
};
const divergence = (values) => {
  const n = values.length;
  return fixture({ values: buffer(values), out: zeros([n]) }, "out",
    ["values", "out", "n"], { n }, [ceil(n, 32)], [32], values.map((v) => v < 0 ? v * 0.25 : v));
};
const reduction = (n, width) => {
  const values = range(n).map((i) => i + 1);
  const blocks = ceil(n, width);
  return fixture({ values: buffer(values), out: zeros([blocks]) }, "out",
    ["values", "out", "n"], { n }, [blocks], [width],
    range(blocks).map((i) => values.slice(i * width, (i + 1) * width).reduce((a, b) => a + b, 0)));
};
const histogram = (tokens) => {
  const n = tokens.length;
  return fixture({ tokens: buffer(tokens, [n], "int32"), counts: zeros([4], "int32") }, "counts",
    ["tokens", "counts", "n"], { n }, [ceil(n, 16)], [16],
    range(4).map((i) => tokens.filter((token) => token === i).length));
};
const scan = (values, width) => {
  let sum = 0;
  return fixture({ values: buffer(values, [values.length], "int32"), out: zeros([values.length], "int32") },
    "out", ["values", "out", "n"], { n: values.length }, [1], [width], values.map((v) => sum += v));
};
const matmul = (m, k, n) => {
  const a = range(m * k).map((i) => i % 7 - 2);
  const b = range(k * n).map((i) => (i % 5 + 1) / 2);
  const expected = range(m * n).map((i) => range(k).reduce((sum, offset) =>
    sum + a[Math.floor(i / n) * k + offset] * b[offset * n + i % n], 0));
  return fixture({ a: buffer(a, [m, k]), b: buffer(b, [k, n]), out: zeros([m, n]) }, "out",
    ["a", "b", "out", "m", "k", "n"], { m, k, n }, [ceil(n, 4), ceil(m, 4)], [4, 4], expected);
};
const softmax = (matrix) => {
  const rows = matrix.length;
  const cols = matrix[0].length;
  const expected = matrix.flatMap((row) => {
    const max = Math.max(...row);
    const exps = row.map((v) => Math.exp(v - max));
    const total = exps.reduce((a, b) => a + b, 0);
    return exps.map((v) => v / total);
  });
  return fixture({ values: buffer(matrix.flat(), [rows, cols]), out: zeros([rows, cols]) }, "out",
    ["values", "out", "rows", "cols"], { rows, cols }, [rows], [32], expected);
};

const gather = (positions) => {
  const n = positions.length;
  const values = range(64).map((i) => 100 + i);
  return fixture({ values: buffer(values), indices: buffer(positions, [n], "int32"), out: zeros([n]) },
    "out", ["values", "indices", "out", "n"], { n }, [1], [8], positions.map((index) => values[index]));
};
const stencil = (n, useShared) => {
  const values = range(n).map((i) => i + 1);
  return fixture({ values: buffer(values), out: zeros([n]) }, "out",
    ["values", "out", "n", "use_shared"], { n, use_shared: useShared }, [ceil(n, 8)], [8],
    values.map((value, i) => (values[i - 1] ?? 0) + value + (values[i + 1] ?? 0)));
};
const precision = (a) => {
  const n = a.length;
  const b = a.map(() => 1);
  const c = a.map((value) => -value);
  return fixture({ a: buffer(a), b: buffer(b), c: buffer(c), out: zeros([n]) }, "out",
    ["a", "b", "c", "out", "n"], { n }, [1], [4],
    a.map((value, i) => Math.fround(Math.fround(value + b[i]) + c[i])));
};
const syncDebug = (n) => fixture({ out: zeros([n], "int32") }, "out", ["out", "n"],
  { n }, [ceil(n, 4)], [4], range(n).map((i) => {
    const next = Math.floor(i / 4) * 4 + (i + 1) % 4;
    return next < n ? next : -1;
  }));
const fusion = (n, useTemp) => {
  const x = range(n).map((i) => i - 4);
  const y = x.map(() => 0.5);
  const alpha = 1.5;
  return fixture({ x: buffer(x), y: buffer(y), temp: zeros([n]), out: zeros([n]) }, "out",
    ["x", "y", "temp", "out", "n", "alpha", "use_temp"], { n, alpha, use_temp: useTemp },
    [ceil(n, 8)], [8], x.map((value, i) => Math.max(0, alpha * value + y[i])));
};

export const modules = [
  {
    title: "CUDA foundations",
    description: "Write a GPU value, understand how a kernel is prepared, then map threads to arrays.",
    lessons: ["first-value", "first-launch", "vector-add", "grid-stride"],
  },
  {
    title: "Memory and execution",
    description: "Count data transfers and see how groups of threads access memory and take branches.",
    lessons: ["transfers", "coalescing", "divergence"],
  },
  {
    title: "Parallel patterns",
    description: "Use cooperating threads to add values, count categories, and compute running totals.",
    lessons: ["reduction", "histogram", "scan"],
  },
  {
    title: "Reusing data and computing probabilities",
    description: "Share values across threads to work with matrices and turn scores into probabilities.",
    lessons: ["tiled-transpose", "matmul", "softmax"],
  },
  {
    title: "Design, debug, and tune kernels",
    description: "Work with indirect indices and neighboring data, test rounding and synchronization, then compare designs with fewer memory accesses.",
    lessons: ["gather", "stencil", "precision", "sync-debug", "fusion"],
  },
];

export const lessons = {
  "first-value": {
    sourceTarget: "42",
    title: "Write your first GPU value",
    summary: "Launch one GPU thread, write one value, and copy the result back to the CPU.",
    intro: [
      "Most GPU programs in this course follow the same three moves: copy data to the device, compute there, copy the result back. This lesson is the smallest complete version of that round trip.",
      "A GPU (graphics processing unit) can run many copies of the same function in parallel. A function launched on the GPU is called a kernel. Each thread executes one copy of the kernel.",
      "Numba-CUDA-MLIR is a library for writing GPU kernels in Python. On a native GPU, its compiler prepares the kernel for the device. Here the bundled compiler translates your kernel to PTX instructions and GPGPU-Sim executes them in your browser.",
      { label: "Import the CUDA tools", from: "from numba_cuda_mlir import cuda" },
      "The import makes the library’s kernel and GPU memory tools available as cuda in this program.",
      { label: "Define the kernel", from: "@cuda.jit", through: "out[0] = 42" },
      "@cuda.jit tells the compiler to compile this function as a GPU kernel. The thread running it stores 42 in the first element of out on the GPU.",
      { label: "Launch from main()", from: "kernel[1, 1](out)", through: "result = out.copy_to_host()" },
      "The CPU program is the host and the GPU is the device. This launch runs the kernel on one GPU thread and passes it the device array out. The host then copies the result back.",
    ],
    predict: "The host array starts with [0.0]. The kernel writes 42 to out[0] on the GPU. What does main() print after copying the value back? What will it print if you change 42 to 73?",
    exercise: [
      "Find main() in the program. It creates a CPU array with one float32 value, a 32-bit floating-point number. Which line in main() copies that starting value to the GPU?",
      "Run the starter program and find out = [42.0] in the output.",
      "Change out[0] = 42 to out[0] = 73 and rerun the program. Then add print(out_host.tolist()) just before return result and rerun. Compare the original CPU array with the result copied from the GPU.",
    ],
    explain: "The GPU thread writes to a separate device array. The original CPU array still holds zero. copy_to_host() waits for the GPU result and returns a new CPU array, which main() prints.",
    native: "Run your completed two-print program on an NVIDIA GPU using the native setup in Appendix A. Compare both printed CPU arrays with your browser result.",
    cases: [caseOf("one", "One element", fixture({ out: zeros([1]) }, "out", ["out"], {}, [1], [1], [42]))],
  },
  "first-launch": {
    title: "What happens at the first launch?",
    summary: "Compare kernel preparation and repeated execution in the browser and on a native GPU.",
    prerequisites: ["first-value"],
    cases: [], // Specialised repeated-launch experiment reuses the first-value kernel.
  },
  "vector-add": {
    sourceTarget: "if i < n:",
    title: "One thread, one element",
    summary: "Map threads to array indices and skip threads beyond the end of the input.",
    intro: [
      "The first lesson ran one thread because there was one job. Three additions are three jobs, so this lesson launches several threads. Each thread needs to know which element is its own. Its job is one addition:",
      { formula: "out[i] = a[i] + b[i]" },
    ],
    predict: "Which three sums will the program print? Which launched thread has no valid element?",
    exercise: [
      "Run Three elements · 2 blocks of 2. Compare the three printed sums with your prediction.",
      "Change kernel[2, 2] to kernel[1, 4] in main(). Predict and run again. Does the different grouping change the sums?",
      "Change kernel[1, 4] to kernel[1, 2]. Predict and run. Which element still holds its initial value?",
    ],
    explain: "For three elements, four launched threads cover indices 0, 1, 2 and 3. Only the first three have valid destinations. With two launched threads, index 2 has no owner, so its initial value remains. The same global index accesses the same element regardless of block placement on the GPU.",
    native: "Run your exported addition program on an NVIDIA GPU. Compare the printed array for 2 × 2 and 1 × 2 with your browser results.",
    cases: [caseOf("three", "Three elements · 2 blocks of 2", fixture({a:buffer([1,2,3]),b:buffer([10,20,30]),out:zeros([3])},"out",["a","b","out","n"],{n:3},[2],[2],[11,22,33]))],
  },
  "grid-stride": {
    sourceTarget: "cuda.gridDim.x * cuda.blockDim.x",
    title: "Grid-stride loops",
    summary: "Use a loop so each thread can visit more than one array index.",
    intro: [
      "The previous lesson left out[2] unwritten when kernel[1, 2] ran out of threads. The loop removes that limit: any launch can now cover any array length, because each thread starts at its own index and jumps ahead by the total number of threads. The lessons that follow return to the simplest one-element-per-thread form so each new idea stands alone; the loop remains the tool whenever one launch must cover any array length.",
      "A grid is the collection of blocks in a launch. For a one-dimensional grid and block, cuda.gridDim.x counts blocks and cuda.blockDim.x counts threads per block.",
      { label: "Step by the total thread count", from: "first = cuda.grid(1)",
        through: "out[i] = values[i] * 2" },
      "Each thread starts at its global index, first. The stride is the step between indices visited by that thread. Here it equals the total number of threads. The loop stops before n, the array length, so each thread covers a different set of valid indices.",
    ],
    predict: "With 16 threads total and 35 elements, which indices does Block 0, Thread 3 visit?",
    exercise: [
      "Run 35 elements · 16 threads total. Follow the loop for Block 0, Thread 3 by listing range(3, 35, 16). Check the output values at those indices.",
      "Change kernel[2, 8] to kernel[2, 4] in main() and rerun. List range(3, 35, 8) and check that the resulting array stays the same.",
      "For the eight-thread launch, calculate the indices Thread 3 would visit in each block if the stride were only four. Which index appears in both lists?",
    ],
    explain: "In the 35-element examples, Block 0, Thread 3 visits 3 and 19 with stride 16, or 3, 11, 19, and 27 with stride 8. With stride 4, both inspected threads visit index 7. In the 7-element example with 16 launched threads, global threads 0–6 each visit one element; threads 7–15 visit none.",
    native: "In the original four-thread, nine-element multiplication cell of the GPU notebook, add if first == 3: immediately after the loop’s assignment, and indent print(i) beneath it. Predict which indices global thread 3 prints, then run on an NVIDIA GPU. Prints from different threads may appear in different orders.",
    cases: [caseOf("stride-16", "35 elements · 16 threads total", stride(35, 8)), caseOf("stride-8", "35 elements · 8 threads total", stride(35, 4)), caseOf("short-7", "7 elements · 16 threads total", stride(7, 8)), caseOf("nine-4", "9 elements · 4 threads total", stride(9, 2))],
  },
  transfers: {
    sourceTarget: "out[i] = alpha * x[i] + y[i]",
    title: "Count bytes copied between CPU and GPU",
    defaultCaseId: "affine-8",
    summary: "Separate the bytes that cross between CPU and GPU from work that stays on the GPU.",
    intro: [
            "Every program so far has copied data between the CPU and the GPU without counting the cost. This lesson counts the bytes that cross. Only explicit array copies count: cuda.to_device sends an array to the GPU, and copy_to_host brings one back. The kernel’s reads and writes of arrays already on the GPU copy nothing, and neither does reserving the output with cuda.device_array. The kernel also gains a plain number, alpha:",
      { formula: "out[i] = alpha * x[i] + y[i]" },
      "alpha is not an array, so the program makes no copy of it: its four bytes travel inside the launch. The count therefore covers x and y going to the GPU and out coming back.",
      { label: "Allocate, launch, and copy back in the 33-element case", from: "out = cuda.device_array(33, dtype=np.float32)",
        through: "result = out.copy_to_host()" },
      "cuda.device_array reserves space for out on the GPU. After the kernel writes to out, copy_to_host copies its contents to the CPU.",
      { label: "Read and write arrays already on the GPU", from: "if i < n:", through: "out[i] = alpha * x[i] + y[i]" },
      "Each active thread reads one element from each input and writes one value to out. These are global memory accesses because the arrays are in GPU memory available to all threads. The arrays use float32, a format that takes four bytes per element.",
    ],
    predict: "In the 33-element case, how many bytes of array data cross between host and device if x and y start on the host and out returns to the host?",
    exercise: [
      "Run 33 elements. Inside main(), just before return result, add print(x_host.nbytes, y_host.nbytes, result.nbytes). Rerun and add those three byte counts.",
      "Find the allocation of out in main(). In the kernel, count the array reads and writes in the assignment for one active thread. Multiply by 33 and compare the counts with the three host–device copies.",
      "Run the 8 elements case and repeat the byte count. In both cases explain how the test i < n determines how many threads touch the arrays.",
    ],
    explain: "In the 33-element case each copy moves 132 bytes, for 396 bytes total. The kernel performs 66 array reads and 33 writes. For eight elements the three copies total 96 bytes. The GPU allocation for out reserves storage.",
    native: "Run the affine investigation in Appendix A. Compare Kernel (ms) and Round trip (ms) across input sizes, then compare the measured times for one and two streams.",
    cases: [caseOf("affine-33", "33 elements", affine(33)), caseOf("affine-8", "8 elements", affine(8))],
  },
  coalescing: {
    sourceTarget: "out[col, row] = values[row, col]",
    title: "Group nearby memory accesses",
    summary: "See how transposing a matrix changes the grouping of memory addresses.",
    intro: [
      "The transfers lesson counted bytes copied between CPU and GPU. This lesson looks inside the GPU at how a warp groups the addresses its threads read and write. Consecutive reads fall in a few 32-byte sectors, while the scattered writes of a transpose touch many more.",
      "A streaming multiprocessor (SM) executes the threads of a block in groups called warps. Each warp has 32 positions called lanes. A partial warp leaves some lanes unused. In a two-dimensional block, lanes are numbered across x before moving to the next y. The kernel uses x for the column and y for the row.",
      { label: "Read one matrix element and swap its coordinates", from: "col, row = cuda.grid(2)",
        through: "out[col, row] = values[row, col]" },
      "cuda.grid(2) gives the thread’s global x and y coordinates. A transpose swaps the row and column of each value. Because the arrays store each row together, adjacent lanes read consecutive columns of values and write to different rows of out.",
      "A sector is an aligned group of 32 bytes. Eight float32 values fit in a sector. Count word offsets in four-byte units from the start of an array. For the address calculations below, assume each array starts on a sector boundary.",
    ],
    predict: transposePrediction(8,32),
    exercise: [
      "Run 8 rows × 32 columns. In main(), add print(result[:8, 0]) just before return result. Compare those outputs with the first eight entries of values_host in main().",
      "For Block (0, 0), work out the read and write word offsets for Threads (0, 0) and (7, 0). For a row-major array, offset = row × number of columns + column. Divide the offsets by eight and round down to find their sectors.",
      "Run 5 rows × 13 columns. For Block (1, 1), the first active row has five reads at word offsets 60–64. Use the same formula to count the sectors they occupy.",
    ],
    explain: "In the 8 × 32 case the first eight lanes read one sector and write eight. Across the 32-lane warp, reads cover four sectors and writes cover 32. In the 5 × 13 edge block, consecutive offsets 60–64 cover two sectors. Hardware traffic also depends on caching and the instructions the GPU runs.",
    native: "In Appendix A, profile the direct and tiled transposes at the same shape. Compare effective bandwidth and inspect global load and store sectors in Nsight Compute.",
    cases: [caseOf("wide", "8 rows × 32 columns", transpose(8, 32, 32, 1)), caseOf("narrow", "5 rows × 13 columns", transpose(5, 13, 8, 4))],
  },
  divergence: {
    sourceTarget: "if x < 0:",
    title: "When threads take different branches",
    summary: "See how rearranging the same values changes which warps take different paths.",
    intro: [
      "So far every thread has executed the same statements as its neighbors. This lesson shows what happens when lanes in one warp choose different paths, and how rearranging the input values changes which warps split their work.",
      "A warp is a group of 32 CUDA threads on NVIDIA GPUs. A lane is a thread’s position within its warp. Each 32-thread block in this example contains one warp. A branch chooses a path through code. Warp divergence occurs when lanes in the same warp choose different paths.",
      { label: "Choose a path for each input", from: "x = values[i]", through: "out[i] = x" },
      "The kernel multiplies negative inputs by positive 0.25, preserving their sign, and copies nonnegative inputs unchanged. Here the output sign tells you which path the lane took.",
    ],
    predict: "What first two values will the starter print? With the count edit, how many negative outputs will it report for Blocks 0 and 1?",
    exercise: [
      "Run Alternating signs. Compare the first two inputs, −1 and 2, with the first two output values. Which input was multiplied by 0.25?",
      "In main(), add print(np.count_nonzero(result[:32] < 0), np.count_nonzero(result[32:] < 0)) just before return result. The first count is for Block 0 and the second for Block 1.",
      "Run Grouped signs, whose first two inputs are −1 and −3, and repeat the count. In which case does a warp have lanes that take both paths?",
    ],
    explain: "Reordering the inputs leaves the overall sign counts unchanged. The lane model shows how rearranging those inputs can change which lanes take each path. When the paths need different instructions, a warp may execute one path’s instructions with the other lanes inactive. Fewer lanes then do useful work on those instructions. A uniform warp avoids this mixed-path effect. The compiler can lower the source condition using a branch or predicated instructions. These source-level masks do not measure instruction issue order, reconvergence, or timing.",
    native: "For a controlled timing comparison, use equally sized inputs with the same values reordered. Inspect the compiled instructions before attributing a timing difference to the branch.",
    cases: [
      caseOf("alternating", "Alternating signs", divergence(alternatingValues())),
      caseOf("grouped", "Grouped signs", divergence(groupedValues())),
    ],
  },
  reduction: {
    sourceTarget: "cuda.syncthreads()",
    title: "Add values across a block",
    summary: "Add values in pairs until each block has one partial sum.",
    intro: [
      "A reduction combines many values into fewer results. The kernels so far have written one output per thread; combining many values into one needs threads to share their work. A CPU could add the entire input array in a loop. This kernel divides that work into blocks. Each block adds its own portion of the input to make a partial sum. Threads in a block can share values through shared memory.",
      { label: "Fill scratch before any thread reads a neighbor", from: "scratch[lane] = values[i] if i < n else 0.0",
        through: "cuda.syncthreads()" },
      "In this reduction every launched thread must write its scratch slot and reach the same block barrier (cuda.syncthreads()). The first barrier orders those writes before the dependent reads. The block then adds pairs of values; a barrier orders each round of writes before the next round of reads. The barrier is local to the block. The starter uses a power-of-two block size of at most 32 threads, the size of scratch.",
    ],
    predict: "What partial sum will the printed array contain for each block? What would the CPU get if it added those partials?",
    exercise: [
      "Run 16 values · 8 threads per block. Record the two partial sums. Manually add the first eight input values and compare with out[0].",
      "At distance four, find the two input values Thread 1 in Block 0 combines. Use the first scratch assignment to work out which threads write those values and what the first barrier makes possible.",
      "Run 19 values · partial block with the starter. Only the last three inputs belong to Block 2. Compare their sum with out[2] and explain why out-of-range threads contribute zero.",
    ],
    explain: "Lane 0 writes one partial sum for each block. A block barrier coordinates threads within a single block. To sum the whole array on the GPU, another kernel launch can reduce the partials, or a different algorithm can coordinate globally. The host can also add the returned partials.",
    native: "In the GPU notebook, print scratch[lane] and scratch[lane + distance] just above the addition for Block 0, Lane 1, at distance four. Optional: on supported NVIDIA hardware, follow the separate Appendix A Compute Sanitizer investigation. Inspect the actual report and exercised paths; a clean report does not prove all synchronization is correct, and a diagnostic is not guaranteed. Do not execute a divergent barrier variant of this lesson.",
    cases: [caseOf("full-16", "16 values · 8 threads per block", reduction(16, 8)), caseOf("tail-19", "19 values · partial block", reduction(19, 8)), caseOf("wide-39", "39 values · 32 threads", reduction(39, 32))],
  },
  histogram: {
    sourceTarget: "cuda.atomic.add(counts, tokens[i], 1)",
    title: "Count inputs by category",
    summary: "Let many threads update shared counters safely with an atomic add.",
    intro: [
      "The kernels so far have given each thread its own element to write. This lesson makes many threads update the same counter at once, with an atomic add so that no update is lost.",
      "A histogram counts how many inputs fall into each category. In this example the inputs are integers called tokens. Their values range from 0 to 3.",
      { label: "Increment the counter selected by this token", from: "cuda.atomic.add(counts, tokens[i], 1)" },
      "cuda.atomic.add reads a counter, adds one, and writes the new value as one update. Each increment is counted even when several threads choose the same counter.",
    ],
    predict: "What four counts and total do you predict? If you try a plain increment, record each run’s observed counts[2] in these notes.",
    exercise: [
      "Run Balanced destinations and then All tokens route to 2. Compare counts[2] and the total of all four counts.",
      "Keep All tokens route to 2. Replace cuda.atomic.add(counts, tokens[i], 1) with counts[tokens[i]] += 1. Run the program several times and record the values of counts[2].",
      "Put the atomic operation back and rerun. Explain how two threads could lose an increment with the plain assignment.",
    ],
    explain: "A short count in the plain-increment experiment shows that increments were lost in that run. A correct count tells you what happened in that run only. The two-thread example shows why the plain increment can still lose an update.",
    native: "For a timing comparison, use equally sized, larger balanced and single-destination inputs. Reset the counters before each launch.",
    cases: [caseOf("balanced", "Balanced destinations", histogram(range(32).map((i) => i % 4))), caseOf("hot", "All tokens route to 2", histogram(Array(32).fill(2)))],
  },
  scan: {
    sourceTarget: "previous = scratch[lane - distance] if lane >= distance else 0\n        cuda.syncthreads()",
    title: "Find positions with running totals",
    summary: "Build running totals and use them to find positions for values you keep.",
    intro: [
      "A scan keeps a running total at every index; an inclusive scan includes the current value: [2, 3, 1] → [2, 5, 6]. This lesson uses a scan to place kept values: mark each value 1 to keep or 0 to skip, then scan the marks. Each kept value’s total minus one is its position in a packed output.",
      { label: "Read, wait, and update one scan stage", from: "previous = scratch[lane - distance] if lane >= distance else 0",
        through: "distance *= 2" },
      "At each step, a thread looks back a fixed distance and saves the old value from scratch before changing its own entry. One barrier lets the threads finish reading. A second barrier lets them finish writing before the distance doubles.",
    ],
    predict: "What seven inclusive running totals will the program print in out?",
    exercise: [
      "Run Keep flags · 7 elements. Read out[6] and subtract one to find the destination of the final kept element.",
      "Follow the assignment to previous for Lane 6. The loop starts at distance one and doubles it on each pass. List the shared-memory indices read by Thread 6.",
      "Run Weighted counts · 13 elements with the starter and compare the last output with the sum of the inputs. Which parts of the algorithm are the same with flags and weights?",
    ],
    explain: "The scan gives every valid lane a running total. For binary keep flags, the totals give the next step enough information to write kept items in their original order. With arbitrary weights, the same scan adds quantities instead.",
    native: "Extend Check the output in the flags notebook with print(actual[[0, 2, 3, 6]] - 1). Those four flags are one, and their output positions are 0, 1, 2, and 3.",
    cases: [caseOf("flags", "Keep flags · 7 elements", scan([1, 0, 1, 1, 0, 0, 1], 8)), caseOf("weights", "Weighted counts · 13 elements", scan([2, 4, 0, 3, 1, 5, 0, 0, 1, 2, 3, 4, 1], 16))],
  },
  "tiled-transpose": {
    sourceTarget: "PADDING = 1",
    title: "Transpose through a shared tile",
    summary: "Pass values through shared memory so neighboring threads can write neighboring output columns.",
    intro: [
      "The coalescing lesson showed a transpose whose reads group but whose writes scatter. This lesson routes each tile through shared memory so neighboring threads write neighboring output columns, then pads the tile so the swapped reads from shared memory avoid bank conflicts (threads waiting on the same shared-memory bank).",
      "A tile is a small rectangular region of a matrix. Each block loads one tile into shared memory. After a barrier, threads read it with the coordinates swapped and write the transposed values.",
      { label: "Set the shared tile’s row width", from: "TILE = 8", through: "TILE_STRIDE = TILE + PADDING" },
      "GPU shared memory is divided into banks that can serve requests independently. In the 32-bank calculation for four-byte values, the bank is the word offset modulo 32. Padding adds an unused word to each row of the tile and changes where the next row starts.",
    ],
    predict: "Which input value will appear at out[2, 5]? If you add the print line, what value will its extra line show?",
    exercise: [
      "Run 8 rows × 8 columns. In main(), add print(result[2, 5]) just before return result. Find the matching input in values_host and identify the thread that loaded it.",
      "Find the shared read of tile[tx, ty] for Thread (2, 0). Its word offset is 2 × TILE_STRIDE. Record the offset and bank with PADDING = 1, then set PADDING = 0, rerun, and calculate them again. Compare the output check.",
      "Run 11 rows × 13 columns with the starter. Check the output and locate the last index (12, 10) in the transposed result.",
    ],
    explain: "Padding moves the start of each shared row. It changes which addresses share a bank, while the transpose still writes the same values. Compare the maximum distinct words per bank for the chosen instruction before drawing a conclusion about the pattern.",
    native: "Run the transpose investigation in Appendix A. Compare direct, unpadded, and padded kernels for the same shape. Inspect shared-load bank conflicts.",
    cases: [caseOf("square", "8 rows × 8 columns", transpose(8, 8, 8, 8)), caseOf("edges", "11 rows × 13 columns", transpose(11, 13, 8, 8))],
  },
  matmul: {
    sourceTarget: "tile_a[ty, tx] = a[row, a_col] if row < m and a_col < k else 0",
    title: "Reuse inputs in matrix multiplication",
    summary: "Reuse pieces of the two input matrices while computing a matrix product.",
    intro: [
      "A matrix product re-reads the same inputs again and again: every value of a and b can serve several threads in a block. This lesson stages tiles of both matrices in shared memory so each loaded value is reused instead of fetched repeatedly.",
      "To compute out[row, col], take one row of a and one column of b. Multiply entries at the same inner index and add the products. This calculation is a dot product. The number of products is the inner dimension k, the number of columns in a and rows in b.",
      { label: "Choose which inputs to stage for this pass", from: "a_col = start + tx",
        through: "tile_b[ty, tx] = b[b_row, col] if b_row < k and col < n else 0" },
      "In each pass the block copies one 4 × 4 tile from each input into shared memory, using zero for positions outside the input. A barrier makes both tiles ready. Each thread adds four products to its own total. A second barrier waits for the threads to finish using both tiles before loading the next pair.",
    ],
    predict: "What value will the first row of the printed matrix contain at out[0, 1]?",
    exercise: [
      "Run 5 × 6 times 6 × 7 and check the result. Find the range with step TILE in the kernel and list the inner indices in each pass.",
      "Trace the assignments to tile_a[0, 2] and tile_a[0, 3] for the first block. In the second pass, what values do these two positions get and why?",
      "Run 4 × 4 times 4 × 4. Compare the number of passes and explain how a value loaded into a shared tile can serve more than one output.",
    ],
    explain: "Each input value staged in a shared tile can serve four threads in its block. The shared reads reuse that value while each thread keeps its own running sum.",
    native: "Use matching input shapes when comparing timings for different matrix multiplication implementations.",
    cases: [caseOf("rectangular", "5 × 6 times 6 × 7", matmul(5, 6, 7)), caseOf("square", "4 × 4 times 4 × 4", matmul(4, 4, 4))],
  },
  softmax: {
    sourceTarget: "math.exp(values[row, col] - row_max)",
    title: "Build a stable softmax",
    summary: "Turn scores into probabilities without overflowing the exponential.",
    intro: [
      "Softmax converts a row of scores, also called logits, to probabilities that add to one: math.exp raises e to the power of each score, and each result is divided by their sum. The exponential of a large score can be too large for the numeric format, which is called overflow. This lesson subtracts the row maximum first, and finds both the maximum and the sum with the block reduction from the reduction lesson.",
      { label: "Write a probability from the shifted score", from: "out[row, col] = math.exp(values[row, col] - row_max) / scratch[0]" },
      "Subtracting the row maximum makes every shifted score zero or negative, so every exponential is at most one. The common shift preserves the probability ratios. One block handles each row and stores the sum of the shifted exponentials in scratch[0]. A thread with no column contributes −∞ to the maximum and zero to the sum.",
    ],
    predict: "Row 1 holds logits −1002, −1001, −1000, −1000 and −1004. Which of its printed probabilities will be largest?",
    exercise: [
      "Run Extreme and equal logits. Find the largest probabilities in row 1. In main(), add print(result.sum(axis=1)) just before return result and check how close both row sums are to 1.",
      "Replace both math.exp(values[row, col] - row_max) calls with math.exp(values[row, col]). In main(), add print(np.isfinite(result).all()) just before return result and rerun. Does the result still contain only finite values?",
      "Choose Two rows · 37 columns, then use Editor tools → Restore starter. In the final loop, list the columns where Lane 0 writes. How does the number of threads per block set their spacing?",
    ],
    explain: "Equal scores in a row use equal exponentials and the same denominator. The shift preserves their proportions in exact arithmetic. Use the printed row sums to see how close the finite-precision results come to one.",
    native: "In Appendix A, run the softmax investigation against torch.softmax on the same float32 buffers. Check the probabilities before comparing CUDA event times.",
    cases: [
      caseOf("extreme", "Extreme and equal logits", softmax([[1000, 999, 1000, 997, -1000], [-1002, -1001, -1000, -1000, -1004]])),
      caseOf("wide-37", "Two rows · 37 columns", softmax([range(37).map((i) => i % 9 - 4), range(37).map((i) => 800 + i % 5)])),
    ],
  },
  gather: {
    defaultCaseId: "spaced",
    sourceTarget: "indices[i]",
    title: "Read values through an index array",
    summary: "Trace a gather, where each output selects an input using a separate index array.",
    intro: ["So far each thread has computed its read positions from its own coordinates. A gather lets the data choose: it uses the contents of indices[i] as a position in values, and thread i writes the value it finds to out[i], so the index array decides which addresses the lanes touch."],
    predict: "In Spaced positions, what number will the program print at out[1]? Use the second entry in indices_host to look up the value.",
    exercise: [
      "Run Consecutive positions and Spaced positions. In each case, find indices_host in main() and match its second index to the value printed at out[1].",
      "For each case, find the sectors touched by the reads from values. Divide each index in indices_host by eight and round down. How many different sector numbers do you get?",
      "Keep Spaced positions. Replace values[indices[i]] with values[i] and rerun. Compare the output and recalculate the sectors for the direct indices 0–7.",
    ],
    explain: "The lanes read the same consecutive positions in indices for both starters. The contents of those entries decide which sectors of values the lanes read. On Spaced positions, the direct edit uses different input positions and changes the result.",
    native: "Profile larger gathers with matching input sizes to see how the address pattern affects GPU traffic. Compare the memory counters with your sector predictions.",
    cases: [caseOf("consecutive", "Consecutive positions", gather(range(8))), caseOf("spaced", "Spaced positions", gather(range(8).map((i) => i * 8)))],
  },
  stencil: {
    defaultCaseId: "shared",
    sourceTarget: "tile[0] = values[i - 1] if i > 0 else 0.0",
    title: "Share neighboring values across threads",
    summary: "Sum each element and its neighbors while reusing inputs in shared memory.",
    intro: ["A thread and its neighbors need many of the same input values. A stencil applies the same rule to nearby inputs at each position; here the rule adds the left neighbor, the center and the right neighbor, and an input position outside the array contributes zero."],
    predict: "In 16 values · shared tile, what sum will the program print at out[8]? Use the three consecutive inputs around position 8.",
    exercise: [
      "Run 16 values · direct reads and 16 values · shared tile. Compare their output arrays. In the direct version, count the array accesses for the two endpoints and for the other fourteen elements.",
      "In the shared version, find the loads of tile[lane + 1], tile[0], and tile[WIDTH + 1]. Count the center values and the valid halo values for the two blocks. Which load supplies the left neighbor of out[8]?",
      "In the shared case, replace tile[0] = values[i - 1] if i > 0 else 0.0 with tile[0] = 0.0. Rerun the program and compare out[8] with the original. Choose 13 values · partial tile, then use Editor tools → Restore starter to check the edge handling.",
    ],
    explain: "At the block boundary, Block 0 reads values[8] into its right halo and Block 1 reads values[7] into its left halo. Both reads go to the global input array. Each block holds its own tile. In the 13-value case, lane 5 of Block 1 writes the zero that lane 4 needs for out[12], then both lanes reach the barrier.",
    native: "Use equally sized, larger input arrays to time the two methods. Compare the cost of the extra reads with the cost of shared-memory staging and its barrier.",
    cases: [caseOf("direct", "16 values · direct reads", stencil(16, 0)), caseOf("shared", "16 values · shared tile", stencil(16, 1)),
      caseOf("tail", "13 values · partial tile", stencil(13, 1))],
  },
  precision: {
    sourceTarget: "float32(a[i] + b[i])",
    title: "See how rounding changes a sum",
    summary: "Group the same three values in two orders and check their float32 results.",
    intro: ["Float32 stores a finite set of representable numbers. When an exact sum falls between two representable numbers, the operation rounds it to one of them. Here the same three inputs can give different results when grouped in a different order. The kernel returns to a plain addition on purpose: rounding is visible in the plainest operation, and a third input lets the same values be grouped in two orders."],
    predict: "In Near the precision limit, what values will the original grouping print at out[0] and out[1]?",
    exercise: [
      "Run Near the precision limit. Thread 0 starts with 16,777,216 and Thread 1 starts with 8,388,608. Both add 1 and then subtract their starting value. Compare the two outputs.",
      "In the kernel, change a[i] + b[i] to a[i] + c[i] and first + c[i] to first + b[i]. Rerun and explain why only one result changes.",
      "Choose Smaller integers, then use Editor tools → Restore starter. Check whether the original grouping preserves 1 for both values.",
    ],
    explain: "The first two elements of a are 16,777,216 and 8,388,608. The exact sum is 1 for both threads. At the larger input, the original grouping rounds away the 1 before cancellation. Canceling a and c first preserves the 1 in this example. Changing an addition order can change its rounded result, and which order is more accurate depends on the inputs.",
    native: "In a new notebook cell, compare np.float64(16777216) + 1 - 16777216 with the first float32 output. The extra precision lets the CPU calculation retain 1.",
    cases: [caseOf("near", "Near the precision limit", precision([2 ** 24, 2 ** 23])), caseOf("small", "Smaller integers", precision([100, 1000]))],
  },
  "sync-debug": {
    sourceTarget: "slot[lane] = i if i < n else -1",
    title: "Keep edge threads at the barrier",
    summary: "Follow a partial block to see why a thread without an output still fills its slot and reaches the barrier.",
    intro: [
      "The output bound limits which array positions can be written, not how many threads launch. Shared memory is scratch storage private to each block. This lesson follows four cooperating threads before the output write. A thread with no valid output still has two jobs: it fills a shared slot another thread reads, and it reaches the same barrier as the others. The output guard limits only the final store.",
      { label: "Reach the barrier before checking the output bound", from: "slot[lane] = i if i < n else -1",
        through: "out[i] = slot[(lane + 1) % 4]" },
      "Every thread in a block must participate in the barrier in this program. In the partial-block case, one thread in Block 1 has an index outside the output but supplies a value to another thread.",
    ],
    predict: "Which thread writes slot[3] in Block 1? Which surviving thread reads it, and what would be missing if lane 3 exited before writing?",
    exercise: [
      "Run 8 outputs · two full blocks and then 7 outputs · partial block. Compare out[6] and identify which thread supplied it in each case.",
      "Choose 7 outputs · partial block. Predict out[6], then change the fallback in slot[lane] = i if i < n else -1 from -1 to -9 and Run. Compare out[6] with your previous run; explain why no other output changes.",
      "Use the conceptual examples, not executable edits. Identify the missing producer when lane 3 exits; compare a separate conditional barrier bypass by a still-live lane. Do not predict a barrier outcome or defined faulty output.",
    ],
    explain: "In Block 1 of the seven-output case, lane 3 supplies the fallback for lane 2 at out[6]. Exiting before the write would omit slot[3], even if the barrier released. CUDA block barriers wait for non-exited threads to reach the same call or exit; exit alone is not proof of an invalid barrier. A still-live lane that bypasses a common barrier is a separate synchronization hazard, even when every slot has a value. No faulty result is predicted. The eight-output case has no out-of-range thread to expose these flaws.",
    native: "Optional: Appendix A documents Compute Sanitizer investigations. Use a supported native NVIDIA GPU, driver, CUDA toolkit and sanitizer. Start with the valid program; the separate shared-memory investigation is not this exact early-return kernel. For any intentionally faulty experiment, bound execution with a timeout and inspect actual tool output. A clean report describes only the exercised paths; no hang or diagnostic is guaranteed. No native result is supplied here.",
    cases: [caseOf("partial", "7 outputs · partial block", syncDebug(7)), caseOf("full", "8 outputs · two full blocks", syncDebug(8))],
  },
  fusion: {
    sourceTarget: "if use_temp:",
    title: "Avoid temporary-array reads and writes",
    summary: "Keep a value inside a thread instead of writing it out and reading it back.",
    intro: [
      "The first operation is the scale-and-add kernel from the transfers lesson: it scales x and adds y. The second replaces negative results with zero. Putting both operations in one kernel is called fusion. A thread can keep an intermediate value locally and avoid reading or writing a temporary array.",
      { label: "Use the local value or take the temporary-array path", from: "value = float32(alpha * x[i] + y[i])",
        through: "out[i] = max(value, float32(0))" },
      "The two eight-value cases each launch one kernel. Store temporary writes temp and reads it back; Keep local skips those accesses. The host still allocates and copies temp in both cases. The profiling capstone separately compares two launches with one fused launch.",
    ],
    predict: "In 8 values · store temporary, predict the output. How many array reads and writes could be avoided by keeping the intermediate local?",
    exercise: [
      "Run 8 values · store temporary. Record the output. Count the input reads, temporary reads, temporary writes, and output writes performed by one active thread.",
      "Run 8 values · keep local. Compare the output and identify the two temporary-array operations that disappear. Multiply the per-thread counts by eight for each case.",
      "In the store-temporary program, change if use_temp: to if False: and rerun. Compare the result with the keep-local case.",
    ],
    explain: "For eight elements, Store temporary requests 24 array reads and 16 writes. Keep local requests 16 reads and eight writes. Both return the same values. These source counts exclude host transfers, and compiler transformations and caches can change the physical traffic. The separate native capstone compares two launches with one fused launch.",
    native: "In Appendix A, run the capstone. Compare two launches with a fused launch across input sizes and block sizes. Check whether the measured times support your access-count prediction.",
    cases: [caseOf("temporary", "8 values · store temporary", fusion(8, 1)), caseOf("local", "8 values · keep local", fusion(8, 0)),
      caseOf("tail", "13 values · keep local", fusion(13, 0))],
  },
};
