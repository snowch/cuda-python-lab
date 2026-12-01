"""Worked program: local inclusive scan, global fixup, then stable scatter.
Flags are 0 or 1. Padding is zero; unused output slots retain -9999.
"""
from numba_cuda_mlir import cuda
from numba_cuda_mlir.types import int32
import numpy as np

INPUT = [9,-3,9,6,2,7,-4]
FLAGS = [1,0,1,0,1,1,0]


@cuda.jit
def local_scan(flags, local, totals, n):
    lane = cuda.threadIdx.x
    i = cuda.grid(1)
    scratch = cuda.shared.array(4, dtype=int32)
    scratch[lane] = flags[i] if i < n else 0
    cuda.syncthreads()
    distance = 1
    while distance < 4:
        previous = scratch[lane - distance] if lane >= distance else 0
        cuda.syncthreads()
        if lane >= distance:
            scratch[lane] += previous
        cuda.syncthreads()
        distance *= 2
    if i < n:
        local[i] = scratch[lane]
    if lane == 3:
        totals[cuda.blockIdx.x] = scratch[lane]


@cuda.jit
def fixup(local, totals, prefix, n):
    i = cuda.grid(1)
    block = cuda.blockIdx.x
    if i < n and block == 0:
        offset = 0
        for j in range(block):
            offset += totals[j]
        prefix[i] = offset + local[i]


@cuda.jit
def scatter(values, flags, prefix, out, n):
    i = cuda.grid(1)
    if i < n and flags[i] == 1:
        position = prefix[i]
        # The deliberately incomplete fixup leaves a poisoned prefix.
        # Never turn that sentinel into an out-of-bounds write.
        if position > 0 and position <= n:
            out[position - 1] = values[i]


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
