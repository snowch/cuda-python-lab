from numba_cuda_mlir import cuda
from numba_cuda_mlir.types import int32


@cuda.jit
def kernel(out, n):
    i = cuda.grid(1)
    lane = cuda.threadIdx.x
    slot = cuda.shared.array(4, dtype=int32)
    slot[lane] = i if i < n else -1
    cuda.syncthreads()
    if i < n:
        out[i] = slot[(lane + 1) % 4]


# Host code
def main():
    import numpy as np
    from numba_cuda_mlir import cuda

    out_host = np.zeros(7, dtype=np.int32)
    out = cuda.to_device(out_host)

    kernel[2, 4](out, 7)
    result = out.copy_to_host()
    print("out =", result.tolist())
    print(f"First saved result: {result.flat[0]}")
    return result


if __name__ == "__main__":
    actual = main()
