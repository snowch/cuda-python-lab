from numba_cuda_mlir import cuda
from numba_cuda_mlir.types import float32


@cuda.jit
def kernel(a, b, c, out, n):
    i = cuda.grid(1)
    if i < n:
        first = float32(a[i] + b[i])
        out[i] = float32(first + c[i])


# Host code
def main():
    import numpy as np
    from numba_cuda_mlir import cuda

    a_host = np.array([16777216, 8388608], dtype=np.float32)
    a_host[0] = np.float32(16777218)
    a = cuda.to_device(a_host)

    b_host = np.array([1, 1], dtype=np.float32)
    b = cuda.to_device(b_host)

    c_host = np.array([-16777216, -8388608], dtype=np.float32)
    c_host[0] = -a_host[0]
    c = cuda.to_device(c_host)

    out_host = np.zeros(2, dtype=np.float32)
    out = cuda.to_device(out_host)

    kernel[1, 4](a, b, c, out, 2)
    result = out.copy_to_host()
    print("out =", result.tolist())
    return result


if __name__ == "__main__":
    actual = main()
