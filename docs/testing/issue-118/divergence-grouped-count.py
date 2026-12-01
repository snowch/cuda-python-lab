from numba_cuda_mlir import cuda


@cuda.jit
def kernel(values, out, n):
    i = cuda.grid(1)
    if i < n:
        x = values[i]
        if x < 0:
            out[i] = x * 0.25
        else:
            out[i] = x


# Host code
def main():
    import numpy as np
    from numba_cuda_mlir import cuda

    values_host = np.array([
        -1, -3, -5, -7, -9, -11, -13, -15,
        -17, -19, -21, -23, -25, -27, -29, -31,
        -33, -35, -37, -39, -41, -43, -45, -47,
        -49, -51, -53, -55, -57, -59, -61, -63,
        2, 4, 6, 8, 10, 12, 14, 16,
        18, 20, 22, 24, 26, 28, 30, 32,
        34, 36, 38, 40, 42, 44, 46, 48,
        50, 52, 54, 56, 58, 60, 62, 64,
    ], dtype=np.float32)
    values = cuda.to_device(values_host)

    out_host = np.zeros(64, dtype=np.float32)
    out = cuda.to_device(out_host)

    kernel[2, 32](values, out, 64)
    result = out.copy_to_host()
    print("out =", result.tolist())
    print(np.count_nonzero(result[:32] < 0), np.count_nonzero(result[32:] < 0))
    return result


if __name__ == "__main__":
    actual = main()
