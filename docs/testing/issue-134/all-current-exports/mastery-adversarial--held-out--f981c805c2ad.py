"""Worked program: a value comparison and a separate ownership count.
Only the visit kernel uses repeated ownership, with atomic addition.
"""
from numba_cuda_mlir import cuda
import numpy as np

INPUT = [0,1,0,-3,6,0,9]


@cuda.jit
def double(values, out, n):
    idx = cuda.grid(1)
    if idx < n:
        out[idx] = values[idx] + values[idx] + 1

@cuda.jit
def count_visits(visits, n):
    start = cuda.grid(1)
    step = cuda.gridDim.x * cuda.blockDim.x
    for loc in range(start, n, step):
        cuda.atomic.add(visits, loc, 1)

def main():
    n = len(INPUT)
    if n == 0:
        raise ValueError("Choose a nonempty input.")
    values = cuda.to_device(np.array(INPUT, dtype=np.int32))
    out = cuda.to_device(np.zeros(n, dtype=np.int32))
    visits = cuda.to_device(np.zeros(n, dtype=np.int32))
    blocks = (n + 1) // 2
    double[blocks, 2](values, out, n)
    count_visits[2, 2](visits, n)
    result = out.copy_to_host()
    counted = visits.copy_to_host()
    print("out =", result.tolist())
    print("shape =", list(result.shape))
    print("dtype =", str(result.dtype))
    print("visits =", counted.tolist())
    print("visits_shape =", list(counted.shape))
    print("visits_dtype =", str(counted.dtype))


if __name__ == "__main__":
    main()
