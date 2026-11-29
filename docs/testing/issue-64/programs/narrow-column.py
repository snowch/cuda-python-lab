from numba_cuda_mlir import cuda


@cuda.jit
def kernel(values, out, rows, cols):
    col, row = cuda.grid(2)
    if row < rows and col < cols:
        out[col, row] = values[row, col]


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
        65,
    ], dtype=np.float32).reshape(5, 13)
    values = cuda.to_device(values_host)

    out_host = np.zeros((13, 5), dtype=np.float32)
    out = cuda.to_device(out_host)

    kernel[(2, 2), (8, 4)](values, out, 5, 13)
    result = out.copy_to_host()
    print("out =", result.tolist())
    print(result[:8, 0])
    return result


if __name__ == "__main__":
    actual = main()
