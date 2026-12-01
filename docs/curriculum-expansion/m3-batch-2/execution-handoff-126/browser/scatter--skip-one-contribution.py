"""Sum signed input values into destination bins using atomic addition."""
from numba_cuda_mlir import cuda
import numpy as np

INPUT = [5,-2,4,7,-3]
DEST = [1,1,3,1,3]
BINS = 5


@cuda.jit
def scatter(values, destinations, out, n, bins):
    i = cuda.grid(1)
    if i < n and i != 1:
        d = destinations[i]
        if 0 <= d and d < bins:
            cuda.atomic.add(out, d, values[i])


def main():
    n = len(INPUT)
    if n == 0 or len(DEST) != n or BINS < 1:
        raise ValueError("Use matching nonempty values/destinations and positive bins.")
    values = cuda.to_device(np.array(INPUT, dtype=np.int32))
    destinations = cuda.to_device(np.array(DEST, dtype=np.int32))
    out = cuda.to_device(np.zeros(BINS, dtype=np.int32))
    blocks = (n + 1) // 2
    scatter[blocks, 2](values, destinations, out, n, BINS)
    result = out.copy_to_host()
    print("out =", result.tolist())
    print("shape =", list(result.shape))
    print("dtype =", str(result.dtype))


if __name__ == "__main__":
    main()
