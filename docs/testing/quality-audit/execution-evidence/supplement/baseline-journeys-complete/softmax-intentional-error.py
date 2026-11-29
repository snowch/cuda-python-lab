import math

from numba_cuda_mlir import cuda
from numba_cuda_mlir.types import float32


@cuda.jit
def kernel(values, out, rows, cols):
    scratch = cuda.shared.array(32, dtype=float32)
    row, lane = cuda.blockIdx.x, cuda.threadIdx.x
    if row >= rows:
        return

    local_max = -math.inf
    for col in range(lane, cols, cuda.blockDim.x):
        local_max = max(local_max, values[row, col])
    scratch[lane] = local_max
    cuda.syncthreads()

    distance = cuda.blockDim.x // 2
    while distance > 0:
        if lane < distance:
            scratch[lane] = max(scratch[lane], scratch[lane + distance])
        cuda.syncthreads()
        distance //= 2

    row_max = scratch[0]
    cuda.syncthreads()
    local_sum = float32(0)
    for col in range(lane, cols, cuda.blockDim.x):
        local_sum += math.exp(values[row, col])
    scratch[lane] = local_sum
    cuda.syncthreads()

    distance = cuda.blockDim.x // 2
    while distance > 0:
        if lane < distance:
            scratch[lane] += scratch[lane + distance]
        cuda.syncthreads()
        distance //= 2

    for col in range(lane, cols, cuda.blockDim.x):
        out[row, col] = math.exp(values[row, col]) / scratch[0]


# Host code
def main():
    raise ValueError('quality audit marker')
    import numpy as np
    from numba_cuda_mlir import cuda

    values_host = np.array([
        1000, 999, 1000, 997, -1000, -1002, -1001, -1000,
        -1000, -1004,
    ], dtype=np.float32).reshape(2, 5)
    values = cuda.to_device(values_host)

    out_host = np.zeros((2, 5), dtype=np.float32)
    out = cuda.to_device(out_host)

    kernel[2, 32](values, out, 2, 5)
    result = out.copy_to_host()
    print("out =", result.tolist())
    print(result.sum(axis=1))
    print(np.isfinite(result).all())
    return result


if __name__ == "__main__":
    actual = main()
