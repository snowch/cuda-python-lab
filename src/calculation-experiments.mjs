// A single editable worked problem per route. The older calculated challenges
// retain their original case indices, checks, and notes on the investigation route.
export const calculationExperiments = {
  'mastery-inference-accounting': {
    mode:'python', title:'Count attention work and KV storage',
    intro:'Prefill processes all prompt positions. Decode processes one new position, attending to the stored context. Count query/key pairs for each query head; stored keys and values are shared by groups of query heads.',
    assumptions:'One layer, four query heads and two KV heads, dimension 2, two-byte KV elements, 32 weight parameters of two bytes. Logical reads assume no KV reuse and ideal weight reuse within each step. Omit softmax, other layers, workspaces and allocator overhead. These are counts, not measured GPU traffic or time.',
    steps:['Predict and run `PROMPT = 4`. Compare Query/key pairs and KV after (B).','Change `PROMPT` to `8`. Predict both pair counts, then run again. Which grows faster with prompt length?'],
    question:'How do the prefill and decode counts change when the prompt doubles?',
    takeaway:'Causal prefill counts a triangular set of query/key pairs; one decode position reads a linearly growing context. KV capacity grows with stored tokens, not query heads.',
    source:`PROMPT = 4
QUERY_HEADS = 4
KV_HEADS = 2
DIM = 2
ELEMENT_BYTES = 2
WEIGHT_PARAMS = 32
WEIGHT_BYTES = 2
BUDGET = 128

assert 1 <= PROMPT <= 10000
assert QUERY_HEADS % KV_HEADS == 0
kv_per_token = 2 * KV_HEADS * DIM * ELEMENT_BYTES
weights = WEIGHT_PARAMS * WEIGHT_BYTES

def account(name, positions, pairs, previous_tokens):
    kv_read = pairs * 2 * DIM * ELEMENT_BYTES
    kv_write = positions * kv_per_token
    kv_after = (previous_tokens + positions) * kv_per_token
    flops = pairs * 4 * DIM + positions * 2 * WEIGHT_PARAMS
    print(name)
    print("Query/key pairs:", pairs)
    print("KV after (B):", kv_after)
    print("Selected logical bytes:", weights + kv_read + kv_write)
    print("Useful FLOPs:", flops)
    print("Capacity fits:", weights + kv_after <= BUDGET)

prefill_pairs = QUERY_HEADS * sum(range(1, PROMPT + 1))
account("Prefill", PROMPT, prefill_pairs, 0)
account("Decode", 1, QUERY_HEADS * (PROMPT + 1), PROMPT)
`
  },
  'mastery-inference-capstone': {
    mode:'cuda', title:'Compare projection accuracy and storage',
    intro:'Choose a configuration that satisfies both the capacity and error limits. The GPU computes a tiny scalar dot product for each input. Python reconstructs quantised weights before copying them to the simulated GPU.',
    assumptions:'This tests actual scalar arithmetic in GPGPU-Sim, not an INT8 backend or LLM. The storage calculation assumes packed INT8 weights plus a four-byte scale, input/output FP32 payloads and a 16-byte workspace; the actual scalar program uses reconstructed float32 values. Compare both outputs with a CPU reference.',
    steps:['Predict and run the three configurations with `BUDGET = 64`. Which meet both limits?','Change `BUDGET` to `63` and run. Then restore 64 and try changing the coarse scale from `0.5` to `0.0625` in `SCALES`. Explain the changed error and feasibility.'],
    question:'Which configurations fit both limits, and why?',
    takeaway:'A smaller representation is useful only if its output remains accurate enough. Logical storage estimates do not establish actual GPU allocation or speed.',
    source:`import numpy as np
from numba_cuda_mlir import cuda

BUDGET = 64
ERROR_LIMIT = 0.0625
SCALES = [None, 0.125, 0.5]

@cuda.jit
def project(inputs, weights, out, rows, n):
    i = cuda.grid(1)
    if i < rows:
        total = 0.0
        for j in range(n):
            total += inputs[i, j] * weights[j]
        out[i] = total

weights = np.array([0.125, 0.375, 2, -1], dtype=np.float32)
inputs = np.array([[1, 2, 1, 0], [0, 1, -1, 2]], dtype=np.float32)
reference = inputs @ weights
d_inputs = cuda.to_device(inputs)
print("Reference:", reference.tolist())

for scale in SCALES:
    if scale is None:
        reconstructed = weights
        weight_bytes = weights.nbytes
    else:
        q = np.clip(np.rint(weights / scale), -127, 127)
        reconstructed = (q * scale).astype(np.float32)
        weight_bytes = weights.size + 4
    d_weights = cuda.to_device(reconstructed)
    out = cuda.to_device(np.zeros(len(inputs), dtype=np.float32))
    project[1, 4](d_inputs, d_weights, out, len(inputs), weights.size)
    actual = out.copy_to_host()
    error = float(np.max(np.abs(actual - reference)))
    storage = weight_bytes + inputs.nbytes + actual.nbytes + 16
    print("Scale:", scale, "Output:", actual.tolist())
    print("Model bytes:", storage, "Max error:", error)
    print("Feasible:", storage <= BUDGET and error <= ERROR_LIMIT)
`
  },
  'jetson-power': {
    mode:'python', title:'Integrate uneven power samples',
    intro:'Module power in watts is energy per second. For adjacent readings, assume power changes linearly; the average of the two endpoint powers times the elapsed seconds gives the interval energy.',
    assumptions:'Hypothetical module readings, warmup excluded. No interpolation across missing readings, no extrapolation, no native Jetson measurements. Throughput counts completed items in the window; it is not per-request latency.',
    steps:['Predict and run the three samples over four seconds. Compare total joules, items/s and J/item.','Replace `SAMPLES` with `[(0, 4), (1, 8), (4, 8)]`. Keep `COMPLETED = 12`. Predict how energy changes despite the same window and throughput.'],
    question:'Why does duration matter when averaging power readings?',
    takeaway:'Energy weights power by elapsed time. An unweighted average of irregular samples gives the wrong energy estimate.',
    source:`SAMPLES = [(0, 4), (2, 8), (4, 4)]
COMPLETED = 12

assert len(SAMPLES) >= 2 and COMPLETED >= 0
energy = 0
for (t0, w0), (t1, w1) in zip(SAMPLES, SAMPLES[1:]):
    assert t1 > t0 and min(w0, w1) >= 0
    joules = (t1 - t0) * (w0 + w1) / 2
    print("Interval:", t0, "to", t1, "s;", joules, "J")
    energy += joules

seconds = SAMPLES[-1][0] - SAMPLES[0][0]
print("Energy (J):", energy)
print("Items/s:", COMPLETED / seconds)
print("J/item:", energy / COMPLETED if COMPLETED else "undefined")
`
  },
  'distributed-partition': {
    mode:'cuda', title:'Reconstruct rank-local matrix products',
    intro:'Data partitioning gives each logical rank different input rows and the full weights. Tensor partitioning gives each rank matching slices of the contracted feature dimension, producing partial output matrices that must be summed.',
    assumptions:'Each rank-local multiplication runs on the same functional simulator, sequentially. No physical multi-GPU execution, parallel launch, transport or timing. Pipeline partitioning assigns successive layers instead; its calculation cases remain available for further study.',
    steps:['With `RANKS = 2` and `MODE = "data"`, predict which input rows each logical rank owns, then Run. Change `RANKS` to `4` and compare ownership and reconstructed result.','Set `RANKS` back to `2` and `MODE` to `"tensor"`. Why do we sum the two partial matrices rather than concatenate them?'],
    question:'Which values belong to each rank, and how must the local results be combined?',
    takeaway:'The split determines the reconstruction: concatenate independent row outputs, sum feature-wise partial products. Correct local arithmetic alone does not establish distributed communication or performance.',
    source:`import numpy as np
from numba_cuda_mlir import cuda

RANKS = 2
MODE = "data"  # or "tensor"
assert RANKS in (1, 2, 4)
assert MODE in ("data", "tensor")

@cuda.jit
def matmul(x, w, out, rows, cols, inner):
    i = cuda.grid(1)
    if i < rows * cols:
        r = i // cols
        c = i % cols
        total = 0.0
        for k in range(inner):
            total += x[r, k] * w[k, c]
        out[r, c] = total

def local_product(x, w):
    rows, inner = x.shape
    cols = w.shape[1]
    result = np.zeros((rows, cols), dtype=np.float32)
    if rows == 0 or inner == 0:
        return result
    dx = cuda.to_device(x)
    dw = cuda.to_device(w)
    dy = cuda.to_device(result)
    matmul[(rows * cols + 3) // 4, 4](
        dx, dw, dy, rows, cols, inner)
    return dy.copy_to_host()

x = np.array([[i+j+1 for j in range(3)] for i in range(5)],
             dtype=np.float32)
w = np.array([[j+k+1 for k in range(2)] for j in range(3)],
             dtype=np.float32)
partials = []
axis = 0 if MODE == "data" else 1
for rank, part in enumerate(np.array_split(x, RANKS, axis=axis)):
    local_w = w if MODE == "data" else np.array_split(w, RANKS)[rank]
    result = local_product(part, local_w)
    partials.append(result)
    owned = np.array_split(np.arange(x.shape[axis]), RANKS)[rank]
    print("Rank:", rank, "Owned rows:" if MODE == "data" else "Owned features:", owned.tolist())
    print("Local input shape:", part.shape)
    print("Local output:", result.tolist())

out = np.concatenate(partials, axis=0) if MODE == "data" else sum(partials)
print("Reconstructed:", out.tolist())
print("Matches CPU reference:", bool(np.array_equal(out, x @ w)))
`
  },
  'distributed-collectives': {
    mode:'python', title:'Execute a logical ring all-reduce',
    intro:'Reduce-scatter adds contributions to each chunk; all-gather circulates the completed chunks. Every rank sends to the next rank in the logical ring. Read every send from the previous step’s snapshot before updating receives.',
    assumptions:'Exact small integers, four bytes per element, equally sized chunks. This is a Python computation of logical messages, not NCCL calls, physical timing or network transport. Floating-point reduction order can change numerical results.',
    steps:['Predict and run the two-rank example. Compare every rank’s output with the independent sum.','Change the first value of the second rank from 5 to 15. Predict which final element changes. Then replace `RANK_INPUTS` with `[[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16]]`. Predict and compare sent bytes per rank.'],
    question:'Which contributions must be added, and which completed chunks must be copied?',
    takeaway:'Each completed chunk must contain each rank’s contribution exactly once; all-gather then copies those completed chunks without summing them again.',
    source:`RANK_INPUTS = [[1, 2, 3, 4], [5, 6, 7, 8]]
p = len(RANK_INPUTS)
assert p in (1, 2, 4)
n = len(RANK_INPUTS[0])
assert n % p == 0 and all(len(row) == n for row in RANK_INPUTS)
width = n // p
chunks = [[row[i*width:(i+1)*width] for i in range(p)]
          for row in RANK_INPUTS]

for phase in ("reduce-scatter", "all-gather"):
    for step in range(p - 1):
        before = [[chunk[:] for chunk in rank] for rank in chunks]
        for rank in range(p):
            sender = (rank - 1) % p
            # Reduce-scatter starts at the sender’s own chunk.
            # All-gather starts at the completed chunk to its right.
            first_chunk = sender if phase == "reduce-scatter" else sender + 1
            index = (first_chunk - step) % p
            sent = before[sender][index]
            if phase == "reduce-scatter":
                chunks[rank][index] = [
                    a + b for a, b in zip(before[rank][index], sent)]
            else:
                chunks[rank][index] = sent[:]
        print(phase, "step", step + 1, chunks)

expected = [sum(column) for column in zip(*RANK_INPUTS)]
outputs = [sum(rank, []) for rank in chunks]
print("Every rank:", outputs)
print("Matches independent sum:", all(row == expected for row in outputs))
print("Sent bytes per rank:", 2 * (p - 1) * width * 4)
`
  },
  'distributed-scaling': {
    mode:'python', title:'Compare feasible rank counts',
    intro:'Strong scaling fixes total work. Divide it across ranks, then add serial setup, the slowest rank’s compute time and communication. Check the per-rank storage budget before interpreting the speedup.',
    assumptions:'Hypothetical costs: serial 2 µs, compute 2 µs per work unit, parallel communication 2 startups of 1 µs plus 8000 bytes at 4 GB/s. No overlap. Replicated weights use 16 B/rank and work buffers 4 B/unit. Costs are declared inputs, not device measurements.',
    steps:['Predict and run the 1, 2 and 4 rank comparisons with `WORK = 8`. Which is fastest and which uses least live storage?','Change `LAST_RANK_SLOWDOWN` to `3` and `BUDGET` to `26`. Which designs fit? Explain why a single-rank speedup comparison is not feasible under this budget.'],
    question:'Does using more ranks guarantee a feasible or faster design?',
    takeaway:'Additional ranks can reduce per-rank storage without guaranteeing speedup; the slowest rank and communication determine the stated critical path.',
    source:`WORK = 8
BUDGET = 64
LAST_RANK_SLOWDOWN = 1
assert WORK > 0 and LAST_RANK_SLOWDOWN >= 1

baseline = 2 + WORK * 2
baseline_fits = 16 + WORK * 4 <= BUDGET
for ranks in (1, 2, 4):
    quotient, extra = divmod(WORK, ranks)
    counts = [quotient + (r < extra) for r in range(ranks)]
    compute = [count * 2 for count in counts]
    if ranks > 1:
        compute[-1] *= LAST_RANK_SLOWDOWN
    communication = 0 if ranks == 1 else 2 + 8000 / (1000 * 4)
    total = 2 + max(compute) + communication
    live = max(16 + count * 4 for count in counts)
    print("Ranks:", ranks, "Work per rank:", counts)
    print("Model time (us):", total, "Max live bytes:", live)
    print("Fits:", live <= BUDGET)
    if baseline_fits and live <= BUDGET:
        print("Model speedup:", round(baseline / total, 3))
    else:
        print("No feasible same-budget speedup comparison")
`
  }
};

export const isCalculationExperiment=slug=>Object.hasOwn(calculationExperiments,slug);
export function addCalculationExperiments(catalog){
  for(const [slug,lesson] of Object.entries(catalog)){
    const spec=calculationExperiments[slug];
    if(!spec)continue;
    // conceptual remains the original checked-calculation capability flag.
    // The extra case is the editor-only source, never an old model case.
    lesson.editorExperiment={mode:spec.mode,index:lesson.cases.length};
    lesson.cases.push({id:'editor-experiment',label:'Editable experiment',program:spec.source});
  }
}
