from numba_cuda_mlir import cuda
from numba_cuda_mlir.types import float32

TILE = 4


@cuda.jit
def kernel(a, b, out, m, k, n):
    tx, ty = cuda.threadIdx.x, cuda.threadIdx.y
    col, row = cuda.grid(2)
    tile_a = cuda.shared.array((TILE, TILE), dtype=float32)
    tile_b = cuda.shared.array((TILE, TILE), dtype=float32)
    total = float32(0)

    for start in range(0, k, TILE):
        a_col = start + tx
        b_row = start + ty
        tile_a[ty, tx] = a[row, a_col] if row < m and a_col < k else 0
        tile_b[ty, tx] = b[b_row, col] if b_row < k and col < n else 0
        cuda.syncthreads()
        for offset in range(TILE):
            total += tile_a[ty, offset] * tile_b[offset, tx]
        cuda.syncthreads()

    if row < m and col < n:
        out[row, col] = total


# Host code
def main():
    import numpy as np
    from numba_cuda_mlir import cuda

    a_host = np.array([
        -2, -1, 0, 1, 2, 3, 4, -2,
        -1, 0, 1, 2, 3, 4, -2, -1,
        0, 1, 2, 3, 4, -2, -1, 0,
        1, 2, 3, 4, -2, -1,
    ], dtype=np.float32).reshape(5, 6)
    a = cuda.to_device(a_host)

    b_host = np.array([
        0.5, 1, 1.5, 2, 2.5, 0.5, 1, 1.5,
        2, 2.5, 0.5, 1, 1.5, 2, 2.5, 0.5,
        1, 1.5, 2, 2.5, 0.5, 1, 1.5, 2,
        2.5, 0.5, 1, 1.5, 2, 2.5, 0.5, 1,
        1.5, 2, 2.5, 0.5, 1, 1.5, 2, 2.5,
        0.5, 1,
    ], dtype=np.float32).reshape(6, 7)
    b = cuda.to_device(b_host)

    out_host = np.zeros((5, 7), dtype=np.float32)
    out = cuda.to_device(out_host)

    kernel[(2, 2), (4, 4)](a, b, out, 5, 6, 7)
    result = out.copy_to_host()
    print("out =", result.tolist())
    print(f"First saved result: {result.flat[0]}")
    return result


if __name__ == "__main__":
    actual = main()
