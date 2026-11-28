from numba_cuda_mlir import cuda


@cuda.jit
def kernel(values, out, n):
    first = cuda.grid(1)
    stride = cuda.gridDim.x * cuda.blockDim.x
    for i in range(first, n, stride):
        out[i] = values[i] * 2


# Host code
@cuda.jit
def count_visits(out, n):
    first = cuda.grid(1)
    stride = cuda.gridDim.x * cuda.blockDim.x
    for i in range(first, n, stride):
        cuda.atomic.add(out, i, 1)

def main():
    import numpy as np
    from numba_cuda_mlir import cuda

    out_host = np.zeros(35, dtype=np.int32)
    out = cuda.to_device(out_host)

    count_visits[2, 8](out, 35)
    result = out.copy_to_host()
    print("out =", result.tolist())
    return result


if __name__ == "__main__":
    actual = main()
