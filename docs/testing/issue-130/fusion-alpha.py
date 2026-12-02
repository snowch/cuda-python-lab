from numba_cuda_mlir import cuda
from numba_cuda_mlir.types import float32


@cuda.jit
def kernel(x, y, temp, out, n, alpha, use_temp):
    i = cuda.grid(1)
    if i < n:
        value = float32(alpha * x[i] + y[i])
        if use_temp:
            temp[i] = value
            value = temp[i]
        out[i] = max(value, float32(0))


# Host code
def main():
    import numpy as np
    from numba_cuda_mlir import cuda

    x_host = np.array([
        -4, -3, -2, -1, 0, 1, 2, 3,
        4, 5, 6, 7, 8,
    ], dtype=np.float32)
    x = cuda.to_device(x_host)

    y_host = np.array([
        0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5,
        0.5, 0.5, 0.5, 0.5, 0.5,
    ], dtype=np.float32)
    y = cuda.to_device(y_host)

    temp_host = np.zeros(13, dtype=np.float32)
    temp = cuda.to_device(temp_host)

    out_host = np.zeros(13, dtype=np.float32)
    out = cuda.to_device(out_host)

    kernel[2, 8](x, y, temp, out, 13, np.float32(2.0), 0)
    result = out.copy_to_host()
    print("out =", result.tolist())
    return result


if __name__ == "__main__":
    actual = main()
