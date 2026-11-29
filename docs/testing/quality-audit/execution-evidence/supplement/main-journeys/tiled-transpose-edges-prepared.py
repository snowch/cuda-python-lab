from numba_cuda_mlir import cuda
from numba_cuda_mlir.types import float32

TILE = 8
PADDING = 1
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
        65, 66, 67, 68, 69, 70, 71, 72,
        73, 74, 75, 76, 77, 78, 79, 80,
        81, 82, 83, 84, 85, 86, 87, 88,
        89, 90, 91, 92, 93, 94, 95, 96,
        97, 98, 99, 100, 101, 102, 103, 104,
        105, 106, 107, 108, 109, 110, 111, 112,
        113, 114, 115, 116, 117, 118, 119, 120,
        121, 122, 123, 124, 125, 126, 127, 128,
        129, 130, 131, 132, 133, 134, 135, 136,
        137, 138, 139, 140, 141, 142, 143,
    ], dtype=np.float32).reshape(11, 13)
    values = cuda.to_device(values_host)

    out_host = np.zeros((13, 11), dtype=np.float32)
    out = cuda.to_device(out_host)

    kernel[(2, 2), (8, 8)](values, out, 11, 13)
    result = out.copy_to_host()
    print("out =", result.tolist())
    return result


if __name__ == "__main__":
    actual = main()
