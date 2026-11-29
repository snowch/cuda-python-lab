from numba_cuda_mlir import cuda
from numba_cuda_mlir.types import int32


@cuda.jit
def kernel(values, out, n):
    scratch = cuda.shared.array(32, dtype=int32)
    lane = cuda.threadIdx.x
    scratch[lane] = values[lane] if lane < n else 0
    cuda.syncthreads()

    distance = 1
    while distance < cuda.blockDim.x:
        previous = scratch[lane - distance] if lane >= distance else 0
        cuda.syncthreads()
        if lane >= distance:
            scratch[lane] += previous
        cuda.syncthreads()
        distance *= 2

    if lane < n:
        out[lane] = scratch[lane]


# Host code
def main():
    import numpy as np
    from numba_cuda_mlir import cuda

    values_host = np.array([1, 0, 1, 1, 0, 0, 1], dtype=np.int32)
    values = cuda.to_device(values_host)

    out_host = np.zeros(7, dtype=np.int32)
    out = cuda.to_device(out_host)

    kernel[1, 8](values, out, 7)
    result = out.copy_to_host()
    print("out =", result.tolist())
    print(f"First saved result: {result.flat[0]}")
    return result


if __name__ == "__main__":
    actual = main()
