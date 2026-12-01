from numba_cuda_mlir import cuda


@cuda.jit
def kernel(a, b, out, n):
    i = cuda.grid(1)
    if i < n:
        out[i] = a[i] + b[i]


# Host code
def main():
    import numpy as np
    from numba_cuda_mlir import cuda

    a_host = np.array([1, 2, 3], dtype=np.float32)
    a = cuda.to_device(a_host)

    b_host = np.array([10, 20, 30], dtype=np.float32)
    b = cuda.to_device(b_host)

    out_host = np.zeros(3, dtype=np.float32)
    out = cuda.to_device(out_host)

    kernel[2, 2](a, b, out, 3)
    result = out.copy_to_host()
    print("out =", result.tolist())
    return result


if __name__ == "__main__":
    actual = main()
    # Independent fixed oracle, not another execution of the kernel.
    if actual.tolist() != [11.0, 22.0, 33.0]:
        raise SystemExit("CPU oracle mismatch")
