from numba_cuda_mlir import cuda


@cuda.jit
def kernel(values, indices, out, n):
    i = cuda.grid(1)
    if i < n:
        out[i] = values[indices[i]]


# Host code
def main():
    import numpy as np
    from numba_cuda_mlir import cuda

    values_host = np.array([
        100, 101, 102, 103, 104, 105, 106, 107,
        108, 109, 110, 111, 112, 113, 114, 115,
        116, 117, 118, 119, 120, 121, 122, 123,
        124, 125, 126, 127, 128, 129, 130, 131,
        132, 133, 134, 135, 136, 137, 138, 139,
        140, 141, 142, 143, 144, 145, 146, 147,
        148, 149, 150, 151, 152, 153, 154, 155,
        156, 157, 158, 159, 160, 161, 162, 163,
    ], dtype=np.float32)
    values = cuda.to_device(values_host)

    indices_host = np.array([0, 8, 16, 24, 32, 40, 48, 56], dtype=np.int32)
    indices_host[:] = [3, 9, 3, 9, 3, 9, 3, 9]
    indices = cuda.to_device(indices_host)

    out_host = np.zeros(8, dtype=np.float32)
    out = cuda.to_device(out_host)

    kernel[1, 8](values, indices, out, 8)
    result = out.copy_to_host()
    print("out =", result.tolist())
    return result


if __name__ == "__main__":
    actual = main()
