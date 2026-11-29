from numba_cuda_mlir import cuda
from numba_cuda_mlir.types import float32

WIDTH = 8
TILE_WIDTH = WIDTH + 2


@cuda.jit
def kernel(values, out, n, use_shared):
    i = cuda.grid(1)
    lane = cuda.threadIdx.x
    if use_shared:
        tile = cuda.shared.array(TILE_WIDTH, dtype=float32)
        tile[lane + 1] = values[i] if i < n else 0.0
        if lane == 0:
            tile[0] = values[i - 1] if i > 0 else 0.0
        if lane == WIDTH - 1:
            tile[WIDTH + 1] = values[i + 1] if i + 1 < n else 0.0
        cuda.syncthreads()
        if i < n:
            out[i] = tile[lane] + tile[lane + 1] + tile[lane + 2]
    elif i < n:
        left = values[i - 1] if i > 0 else 0.0
        right = values[i + 1] if i + 1 < n else 0.0
        out[i] = left + values[i] + right


# Host code
def main():
    import numpy as np
    from numba_cuda_mlir import cuda

    values_host = np.array([
        1, 2, 3, 4, 5, 6, 7, 8,
        9, 10, 11, 12, 13, 14, 15, 16,
    ], dtype=np.float32)
    values = cuda.to_device(values_host)

    out_host = np.zeros(16, dtype=np.float32)
    out = cuda.to_device(out_host)

    kernel[2, 8](values, out, 16, 0)
    result = out.copy_to_host()
    print("out =", result.tolist())
    print(f"First saved result: {result.flat[0]}")
    return result


if __name__ == "__main__":
    actual = main()
