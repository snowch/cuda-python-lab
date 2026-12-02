"""Independent practice: fill the blank kernel body in the course task."""
from numba_cuda_mlir import cuda
from numba_cuda_mlir.types import int32
import numpy as np

INPUT = [4,-1,5,5,1,9,7,8,2]
FLAGS = [1,0,1,1,0,0,0,0,1]


@cuda.jit
def local_scan(flags, local, totals, n):
    tx = cuda.threadIdx.x
    idx = cuda.grid(1)
    shared = cuda.shared.array(4, dtype=int32)
    shared[tx] = flags[idx] if idx < n else 0
    cuda.syncthreads()
    step = 1
    while step < 4:
        earlier = shared[tx - step] if tx >= step else 0
        cuda.syncthreads()
        if tx >= step:
            shared[tx] += earlier
        cuda.syncthreads()
        step *= 2
    if idx < n:
        local[idx] = shared[tx]
    if tx == 3:
        totals[cuda.blockIdx.x] = shared[tx]

@cuda.jit
def fixup(local, totals, prefix, n):
    idx = cuda.grid(1)
    group = cuda.blockIdx.x
    if idx < n:
        offset = 0
        for k in range(group):
            offset += totals[k]
        prefix[idx] = offset + local[idx] + 1

@cuda.jit
def scatter(values, flags, prefix, out, n):
    idx = cuda.grid(1)
    if idx < n and flags[idx] == 1:
        rank = prefix[idx]
        if rank > 0 and rank <= n:
            out[rank - 1] = values[idx]

def main():
    n = len(INPUT)
    if n == 0 or n != len(FLAGS):
        raise ValueError("Choose equal nonempty arrays.")
    if any(flag not in (0, 1) for flag in FLAGS):
        raise ValueError("Flags must be 0 or 1.")
    blocks = (n + 3) // 4
    values = cuda.to_device(np.array(INPUT, dtype=np.int32))
    flags = cuda.to_device(np.array(FLAGS, dtype=np.int32))
    local = cuda.to_device(np.full(n, -9999, dtype=np.int32))
    totals = cuda.to_device(np.full(blocks, -9999, dtype=np.int32))
    prefix = cuda.to_device(np.full(n, -9999, dtype=np.int32))
    out = cuda.to_device(np.full(n, -9999, dtype=np.int32))
    local_scan[blocks, 4](flags, local, totals, n)
    fixup[blocks, 4](local, totals, prefix, n)
    scatter[blocks, 4](values, flags, prefix, out, n)
    for name, device in (("local", local), ("totals", totals), ("prefix", prefix), ("out", out)):
        result = device.copy_to_host()
        print(name, "=", result.tolist())
        print(name + "_shape", "=", list(result.shape))
        print(name + "_dtype", "=", str(result.dtype))


if __name__ == "__main__":
    main()
