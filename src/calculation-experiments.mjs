// A single editable worked problem per route. The older calculated challenges
// retain their original case indices, checks, and notes on the investigation route.
export const calculationExperiments = {
  'mastery-inference-accounting': {
    mode:'python', title:'Count attention work and KV storage',
    excerpts:[
      ['flops = pairs * 4 * DIM + positions * 2 * WEIGHT_PARAMS','flops = pairs * 4 * DIM + positions * 2 * WEIGHT_PARAMS','Each query/key pair costs two dot products of length `DIM` (one for the score, one for the weighted value), each a multiply and an add per element: 4 × DIM. Each position applies every weight once as a multiply-add: 2 × WEIGHT_PARAMS.']
    ],
    intro:'Prefill processes all prompt positions. Decode processes one new position, attending to the stored context. Count query/key pairs for each query head; stored keys and values are shared by groups of query heads.',
    assumptions:'One layer, four query heads and two KV heads, dimension 2, two-byte KV elements, 32 weight parameters of two bytes. Logical reads assume each query head reads its group’s keys and values separately, and ideal weight reuse within each step. `BUDGET = 128` B is a hypothetical limit on weights plus stored KV. Omit softmax, other layers, workspaces and allocator overhead. These are counts, not measured GPU traffic or time.',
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
    excerpts:[
      ['reference = inputs @ weights','reference = inputs @ weights','`@` is NumPy’s matrix product. This CPU result is the reference every scale is checked against.'],
      ['for scale in SCALES:','weight_bytes = weights.size + 4','A scale of `None` means no quantisation: the original float32 weights and their `.nbytes`, the array’s size in bytes. Otherwise `np.rint` rounds each scaled weight to the nearest whole number (exact halves go to the even neighbour) and `np.clip` limits it to −127…127, so one byte per weight plus a 4-byte scale is stored.'],
      ['error = float(np.max(np.abs(actual - reference)))','error = float(np.max(np.abs(actual - reference)))','Subtracting the arrays compares every output with the reference; `np.abs` drops the sign and `np.max` keeps the largest difference, the worst-case error.']
    ],
    intro:'Choose a configuration that satisfies both the capacity and error limits. The GPU computes a tiny scalar dot product for each input. Python reconstructs quantised weights before copying them to the simulated GPU.',
    assumptions:'This tests actual scalar arithmetic in GPGPU-Sim, not an INT8 backend or LLM. The storage calculation assumes packed INT8 weights plus a four-byte scale, input/output FP32 payloads and a 16-byte workspace; the actual scalar program uses reconstructed float32 values. Compare each configuration’s two outputs with the CPU reference.',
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
    excerpts:[
      ['for (t0, w0), (t1, w1) in zip(SAMPLES, SAMPLES[1:]):','for (t0, w0), (t1, w1) in zip(SAMPLES, SAMPLES[1:]):','Each sample is (seconds, watts). `zip(SAMPLES, SAMPLES[1:])` pairs each sample with the next one, so the loop sees every interval once.']
    ],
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
    mode:'multi-cuda', title:'Reconstruct results from two GPUs',
    excerpts:[
      ['axis = 0 if MODE == "data" else 1','local_w = w if MODE == "data" else np.array_split(w, RANKS)[rank]','`np.array_split(x, RANKS, axis=axis)` cuts `x` into `RANKS` nearly equal pieces along one axis: `axis=0` splits rows (data partitioning) and `axis=1` splits columns, the input features (tensor partitioning). Five rows become pieces of 3 and 2. `enumerate` numbers the pieces, so each piece’s number is its rank. In tensor mode each rank also takes the matching rows of `w`.'],
      ['owned = np.array_split(np.arange(x.shape[axis]), RANKS)[rank]','owned = np.array_split(np.arange(x.shape[axis]), RANKS)[rank]','`np.arange(k)` makes the numbers 0 to k − 1. Splitting those the same way shows which row or feature numbers each rank owns.'],
      ['out = np.concatenate(partials, axis=0) if MODE == "data" else sum(partials)','out = np.concatenate(partials, axis=0) if MODE == "data" else sum(partials)','In data mode `np.concatenate(partials, axis=0)` stacks the row results back in order. In tensor mode each rank’s result is a full-size partial product, so `sum(partials)` adds them element by element. The check compares with `x @ w`, NumPy’s matrix product on the CPU; `np.array_equal` is True only if every element matches.']
    ],
    intro:'A rank identifies one participant. Here one Python process controls ranks 0 and 1 on separate simulated GPUs. Data partitioning splits input rows; tensor partitioning splits input features and the matching weight rows. Pipeline partitioning, not run here, assigns successive layers to devices.',
    assumptions:'Each rank has its own GPGPU-Sim instance and memory. For example, `cuda.select_device(0)` selects device 0 for subsequent allocations and launches. `copy_to_host()` returns results to CPU memory. The browser launches sequentially; it does not measure parallel execution or network time.',
    steps:['Run the starter. Check Owned rows, Local output and Matches CPU reference.','Change `MODE = "data"` to `MODE = "tensor"`. Predict the shape of each partial matrix, then Run. Why do we add the partials rather than concatenate them?'],
    question:'Which values belong to each rank, and how must the local results be combined?',
    takeaway:'The split determines the reconstruction: concatenate independent row outputs or sum feature-wise partial products. A pipeline split would instead pass each layer’s output to the device that holds the next layer.',
    source:`import numpy as np
from numba_cuda_mlir import cuda

RANKS = 2
MODE = "data"  # or "tensor"
assert RANKS == 2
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
    cuda.select_device(rank)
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
  'distributed-topology': {
    mode:'multi-cuda', transport:true, title:'Copy data directly between GPUs',
    excerpts:[
      ['values = np.arange(1, N + 1, dtype=np.int32)','values = np.arange(1, N + 1, dtype=np.int32)','`np.arange(1, N + 1)` makes the numbers 1 to N. In the kernel, `a.size` is the array’s element count.'],
      ['cuda.select_device(0)','source_context = cuda.current_context()','`cuda.select_device(0)` makes GPU 0 the current device: later allocations, copies and launches go to it. Launches on one GPU run in order, but nothing orders GPU 1’s work after GPU 0’s, so `cuda.synchronize()` waits until GPU 0 has finished and `sent` holds its final values. A context is CUDA’s state for one device, including its memory; `cuda.current_context()` returns the current device’s context, saved as `source_context`.'],
      ['cuda.select_device(1)','print("Route: peer copy")','With GPU 1 selected, `device_array` reserves `received` in GPU 1’s memory. `can_access_peer(0)` asks whether GPU 1 can reach GPU 0’s memory directly. If it can, `enable_peer_access(source_context.handle)` lets the current context (GPU 1) access GPU 0’s memory; `.handle` identifies GPU 0’s context. `received.copy_to_device(sent)` then copies into `received` from `sent`, GPU to GPU.'],
      ['else:','print("Route: host staged")','Without peer access the data passes through the CPU. The program selects GPU 0 to copy `sent` to the host, then selects GPU 1 and copies that host array into `received`. The method `copy_to_device` accepts a device or a host array as its source. Each array is copied with its own device selected.']
    ],
    intro:'A topology describes which devices are connected. Peer access lets one GPU access memory on another GPU when the hardware and driver support it. NVLink and PCIe are possible connections; the same CUDA Python calls work with either.',
    assumptions:'The browser runs two independent GPGPU-Sim instances. It models a peer connection using declared latency and bandwidth, not measured NVLink hardware. Declared inputs: NVLink — 1 µs startup, 50 GB/s; PCIe — 3 µs startup, 16 GB/s. Each int32 is 4 bytes. Model time (µs) = startup + bytes / (1000 × GB/s). Host-staged copies are not timed.',
    steps:['Run the starter. Check Copied values, Source unchanged and the modeled peer time in Console.','Change `N = 4000` to `N = 2000`. Predict the payload bytes and modeled time, then Run.','To compare connections, keep the Python unchanged. In Editor tools, select PCIe peer model instead of NVLink model, then Run. Which output changes, and why?'],
    question:'What changes when fewer bytes traverse the link? What changes when only the connection changes?',
    takeaway:'The copied data and arithmetic do not depend on the connection speed. Peer capability determines the available route; latency and bandwidth determine the modeled transfer cost. Real hardware needs measurement.',
    source:`import numpy as np
from numba_cuda_mlir import cuda

N = 4000

@cuda.jit
def multiply(a, factor):
    i = cuda.grid(1)
    if i < a.size:
        a[i] *= factor

values = np.arange(1, N + 1, dtype=np.int32)
blocks = (N + 127) // 128

# Produce data on GPU 0.
cuda.select_device(0)
sent = cuda.to_device(values)
multiply[blocks, 128](sent, 2)
cuda.synchronize()
source_context = cuda.current_context()

# Select GPU 1 and check whether it can access GPU 0.
cuda.select_device(1)
received = cuda.device_array(N, dtype=np.int32)
target_context = cuda.current_context()
if target_context.can_access_peer(0):
    target_context.enable_peer_access(source_context.handle)
    received.copy_to_device(sent)
    print("Route: peer copy")
else:
    cuda.select_device(0)
    host = sent.copy_to_host()
    cuda.select_device(1)
    received.copy_to_device(host)
    print("Route: host staged")

# Consume the copied data on GPU 1.
multiply[blocks, 128](received, 3)
out = received.copy_to_host()
cuda.select_device(0)
original = sent.copy_to_host()
print("Payload bytes:", sent.nbytes)
print("Copied values:", bool(np.array_equal(out, values * 6)))
print("Source unchanged:", bool(np.array_equal(original, values * 2)))
`
  },
  'distributed-collectives': {
    mode:'multi-cuda', title:'Reduce and share chunks on two GPUs',
    excerpts:[
      ['local = []','local.append(out)','`local` is an ordinary Python list holding one device array per rank; each array lives on the GPU that was selected when it was created.'],
      ['def send(rank, index):','return local[rank].copy_to_host()[index*width:(index+1)*width]','`send` selects the array’s own GPU before copying it to the host, then slices out one chunk.'],
      ['other = 1 - rank','other = 1 - rank','With two ranks, `1 - rank` is the other one: 1 for rank 0 and 0 for rank 1.'],
      ['gathered = local[rank].copy_to_host()','local[rank].copy_to_device(gathered)','The rank copies its array to the host, fills in the chunk completed by the other rank, and `copy_to_device` overwrites the existing device array with the result.'],
      ['expected = inputs.sum(axis=0).tolist()','expected = inputs.sum(axis=0).tolist()','`sum(axis=0)` adds down the rows, giving one total per column: the sum every rank should end with.']
    ],
    intro:'All-reduce adds the arrays from every rank and returns the same sum to each. We implement the two phases in one Python process, rather than calling NVIDIA’s collective communication library (NCCL). In a ring, each rank sends to the next; two ranks exchange with each other. Reduce-scatter completes a different chunk (two adjacent values here) on each device; all-gather shares those chunks.',
    assumptions:'Each device first adds its four local values to zeros on the GPU. A send reads the device array into CPU memory and selects the intended chunk. The receiving device uploads the data. Host-staged copies and sequential kernels model the ring’s messages, not NCCL, peer access, network bandwidth or GPU timing.',
    steps:['Run the starter. Compare Completed chunk, Every rank and Matches independent sum with the worked example.','Change the first element of the second array from 5 to 15. Predict which completed chunk changes, then Run. Why do both devices see the change?'],
    question:'Which contributions must be added, and which completed chunks must be copied?',
    takeaway:'Reduce-scatter includes each contribution once; all-gather copies completed chunks without adding them again. The same result is available in each device’s separate memory.',
    source:`import numpy as np
from numba_cuda_mlir import cuda

RANK_INPUTS = [[1, 2, 3, 4], [5, 6, 7, 8]]
inputs = np.array(RANK_INPUTS, dtype=np.int32)
assert inputs.shape == (2, 4)
width = 2

@cuda.jit
def add_chunk(local, received, offset):
    i = cuda.grid(1)
    if i < received.size:
        local[offset + i] += received[i]

# Produce the local contributions on each device.
local = []
for rank in range(2):
    cuda.select_device(rank)
    values = cuda.to_device(inputs[rank])
    out = cuda.to_device(np.zeros(4, dtype=np.int32))
    add_chunk[1, 4](out, values, 0)
    local.append(out)

def send(rank, index):
    cuda.select_device(rank)
    return local[rank].copy_to_host()[index*width:(index+1)*width]

# Reduce-scatter: exchange the original contributions.
sent = [send(0, 0), send(1, 1)]
for rank in range(2):
    cuda.select_device(rank)
    other = 1 - rank
    received = cuda.to_device(sent[other])
    add_chunk[1, width](local[rank], received, other * width)
    print("Rank:", rank, "Completed chunk:", other,
          send(rank, other).tolist())

# All-gather: exchange the completed chunks.
completed = [send(0, 1), send(1, 0)]
for rank in range(2):
    cuda.select_device(rank)
    gathered = local[rank].copy_to_host()
    gathered[rank*width:(rank+1)*width] = completed[1-rank]
    local[rank].copy_to_device(gathered)

outputs = []
for rank in range(2):
    cuda.select_device(rank)
    outputs.append(local[rank].copy_to_host().tolist())
expected = inputs.sum(axis=0).tolist()
print("Every rank:", outputs)
print("Matches independent sum:", all(row == expected for row in outputs))
print("Sent bytes per rank:", sent[0].nbytes + completed[0].nbytes)
`
  },
  'distributed-scaling': {
    mode:'python', title:'Compare feasible rank counts',
    excerpts:[
      ['quotient, extra = divmod(WORK, ranks)','counts = [quotient + (r < extra) for r in range(ranks)]','`divmod` returns the whole quotient and the remainder together. `(r < extra)` is True (1) for the first `extra` ranks and False (0) otherwise, so those ranks take one leftover item each.'],
      ['compute[-1] *= LAST_RANK_SLOWDOWN','compute[-1] *= LAST_RANK_SLOWDOWN','`[-1]` is the last element, so only the last rank is slowed down.']
    ],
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
