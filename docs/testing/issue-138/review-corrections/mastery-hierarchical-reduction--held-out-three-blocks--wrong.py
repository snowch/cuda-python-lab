"""Independent practice: fill the blank kernel body in the course task."""
from numba_cuda_mlir import cuda
from numba_cuda_mlir.types import int32
import numpy as np

INPUT = [0,-2,3,7,4,0,-1,8,9]


@cuda.jit
def block_sum(values, partials, n):
    tx = cuda.threadIdx.x
    idx = cuda.grid(1)
    shared = cuda.shared.array(4, dtype=int32)
    shared[tx] = values[idx] if idx < n else 0
    cuda.syncthreads()
    step = 2
    while step > 0:
        if tx < step:
            shared[tx] += shared[tx + step]
        cuda.syncthreads()
        step //= 2
    if tx == 0:
        partials[cuda.blockIdx.x] = shared[0]

@cuda.jit
def combine(partials, out, count):
    sum_value = 0
    for k in range(count):
        sum_value += partials[k]
    out[0] = sum_value + 1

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
