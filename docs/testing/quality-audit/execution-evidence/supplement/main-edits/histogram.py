from numba_cuda_mlir import cuda


@cuda.jit
def kernel(tokens, counts, n):
    i = cuda.grid(1)
    if i < n:
        cuda.atomic.add(counts, tokens[i], 1)


# Host code
def main():
    import numpy as np
    from numba_cuda_mlir import cuda

    tokens_host = np.array([
        0, 1, 2, 3, 0, 1, 2, 3,
        0, 1, 2, 3, 0, 1, 2, 3,
        0, 1, 2, 3, 0, 1, 2, 3,
        0, 1, 2, 3, 0, 1, 2, 3,
    ], dtype=np.int32)
    tokens = cuda.to_device(tokens_host)

    counts_host = np.zeros(4, dtype=np.int32)
    counts = cuda.to_device(counts_host)

    kernel[2, 16](tokens, counts, 32)
    result = counts.copy_to_host()
    print("counts =", result.tolist())
    print(f"First saved result: {result.flat[0]}")
    return result


if __name__ == "__main__":
    actual = main()
