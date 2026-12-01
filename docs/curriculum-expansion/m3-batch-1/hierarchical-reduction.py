"""Worked program: four threads per block, then one thread combines partials.
Integer inputs are deliberately small; this is a correctness exercise.
"""
from numba_cuda_mlir import cuda
from numba_cuda_mlir.types import int32
import numpy as np

INPUT = [3, -2, 5, 1, -4, 8, 2]


@cuda.jit
def block_sum(values, partials, n):
    lane = cuda.threadIdx.x
    i = cuda.grid(1)
    scratch = cuda.shared.array(4, dtype=int32)
    scratch[lane] = values[i] if i < n else 0
    cuda.syncthreads()
    distance = 2
    while distance > 0:
        if lane < distance:
            scratch[lane] += scratch[lane + distance]
        cuda.syncthreads()
        distance //= 2
    if lane == 0:
        partials[cuda.blockIdx.x] = scratch[0]


@cuda.jit
def combine(partials, out, count):
    total = 0
    for j in range(count):
        total += partials[j]
    out[0] = total


def main():
    n = len(INPUT)
    if n == 0:
        raise ValueError("Choose a nonempty input.")
    blocks = (n + 3) // 4
    values = cuda.to_device(np.array(INPUT, dtype=np.int32))
    partials = cuda.to_device(np.full(blocks, -9999, dtype=np.int32))
    out = cuda.to_device(np.full(1, -9999, dtype=np.int32))
    block_sum[blocks, 4](values, partials, n)
    combine[1, 1](partials, out, blocks)
    p = partials.copy_to_host()
    result = out.copy_to_host()
    print("partials =", p.tolist())
    print("partials_shape =", list(p.shape))
    print("partials_dtype =", str(p.dtype))
    print("out =", result.tolist())
    print("shape =", list(result.shape))
    print("dtype =", str(result.dtype))


if __name__ == "__main__":
    main()
