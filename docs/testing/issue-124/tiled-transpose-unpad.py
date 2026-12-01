from numba_cuda_mlir import cuda
from numba_cuda_mlir.types import float32

TILE = 8
PADDING = 0
TILE_STRIDE = TILE + PADDING


@cuda.jit
def kernel(values, out, rows, cols):
    tile = cuda.shared.array((TILE, TILE_STRIDE), dtype=float32)
    tx, ty = cuda.threadIdx.x, cuda.threadIdx.y
    col = cuda.blockIdx.x * TILE + tx
    row = cuda.blockIdx.y * TILE + ty
    if row < rows and col < cols:
        tile[ty, tx] = values[row, col]
    cuda.syncthreads()

    out_row = cuda.blockIdx.x * TILE + ty
    out_col = cuda.blockIdx.y * TILE + tx
    if out_row < cols and out_col < rows:
        out[out_row, out_col] = tile[tx, ty]


# Host code
def main():
    import numpy as np
    from numba_cuda_mlir import cuda

    values_host = np.array([
        1, 2, 3, 4, 5, 6, 7, 8,
        9, 10, 11, 12, 13, 14, 15, 16,
        17, 18, 19, 20, 21, 22, 23, 24,
        25, 26, 27, 28, 29, 30, 31, 32,
        33, 34, 35, 36, 37, 38, 39, 40,
        41, 42, 43, 44, 45, 46, 47, 48,
        49, 50, 51, 52, 53, 54, 55, 56,
        57, 58, 59, 60, 61, 62, 63, 64,
    ], dtype=np.float32).reshape(8, 8)
    values = cuda.to_device(values_host)

    out_host = np.zeros((8, 8), dtype=np.float32)
    out = cuda.to_device(out_host)

    kernel[(1, 1), (8, 8)](values, out, 8, 8)
    result = out.copy_to_host()
    print("out =", result.tolist())
    print(result[0, 2])
    return result


if __name__ == "__main__":
    actual = main()
