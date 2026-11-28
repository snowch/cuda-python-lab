from numba_cuda_mlir import cuda


@cuda.jit
def kernel(values, out, n):
    first = cuda.grid(1)
    stride = cuda.gridDim.x * cuda.blockDim.x
    for i in range(first, n, stride):
        out[i] = values[i] * 2


# Host code
def main():
    import numpy as np
    from numba_cuda_mlir import cuda

    values_host = np.array([
        1, 2, 3, 4, 5, 6, 7, 8,
        9, 10, 11, 12, 13, 14, 15, 16,
        17, 18, 19, 20, 21, 22, 23, 24,
        25, 26, 27, 28, 29, 30, 31, 32,
        33, 34, 35,
    ], dtype=np.float32)
    values = cuda.to_device(values_host)

    out_host = np.zeros(35, dtype=np.float32)
    out = cuda.to_device(out_host)

    kernel[2, 4](values, out, 35)
    result = out.copy_to_host()
    print("out =", result.tolist())
    return result


if __name__ == "__main__":
    actual = main()
