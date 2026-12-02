"""Independent practice: fill the blank kernel body in the course task."""
from numba_cuda_mlir import cuda
import numpy as np

INPUT = [-5,2,6,-1,7,-8]
DEST = [0,2,0,2,0,4]
BINS = 6


@cuda.jit
def scatter(values, destinations, out, n, bins):
    idx = cuda.grid(1)
    if idx < n:
        target = destinations[idx]
        if target >= 0 and target < bins:
            cuda.atomic.add(out, target, values[idx] + 1)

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
