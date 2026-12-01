"""Worked program: one thread owns one cell of a rectangular output.
Read the chapter in README.md before changing the launch or kernel.
"""
from numba_cuda_mlir import cuda
import numpy as np

INPUT = [[1, 2, 3, 4, 5], [6, 7, 8, 9, 10], [11, 12, 13, 14, 15]]


@cuda.jit
def kernel(values, out, rows, cols):
    col, row = cuda.grid(2)
    if row < rows and col < cols:
        out[row, col] = values[row, col] + 10 * row + col


def main():
    host = np.array(INPUT, dtype=np.int32)
    rows, cols = host.shape
    if rows == 0 or cols == 0:
        raise ValueError("Choose a nonempty rectangular matrix.")
    threads = (2, 2)
    blocks = ((cols + 1) // 2, (rows + 1) // 2)
    values = cuda.to_device(host)
    out = cuda.to_device(np.full((rows, cols), -9999, dtype=np.int32))
    kernel[blocks, threads](values, out, rows, cols)
    result = out.copy_to_host()
    print("out =", result.tolist())
    print("shape =", list(result.shape))
    print("dtype =", str(result.dtype))


if __name__ == "__main__":
    main()
