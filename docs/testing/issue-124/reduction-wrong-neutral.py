from numba_cuda_mlir import cuda
from numba_cuda_mlir.types import float32


@cuda.jit
def kernel(values, out, n):
    scratch = cuda.shared.array(32, dtype=float32)
    lane = cuda.threadIdx.x
    i = cuda.grid(1)
    scratch[lane] = values[i] if i < n else 1.0
    cuda.syncthreads()

    distance = cuda.blockDim.x // 2
    while distance > 0:
        if lane < distance:
            scratch[lane] += scratch[lane + distance]
        cuda.syncthreads()
        distance //= 2

    if lane == 0:
        out[cuda.blockIdx.x] = scratch[0]


# Host code
def main():
    import numpy as np
    from numba_cuda_mlir import cuda

    values_host = np.array([
        1, 2, 3, 4, 5, 6, 7, 8,
        9, 10, 11, 12, 13, 14, 15, 16,
        17, 18, 19,
    ], dtype=np.float32)
    values = cuda.to_device(values_host)

    out_host = np.zeros(3, dtype=np.float32)
    out = cuda.to_device(out_host)

    kernel[3, 8](values, out, 19)
    result = out.copy_to_host()
    print("out =", result.tolist())
    return result


if __name__ == "__main__":
    actual = main()
