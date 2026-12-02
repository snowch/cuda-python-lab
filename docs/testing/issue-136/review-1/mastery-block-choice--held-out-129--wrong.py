"""Independent practice: fill the blank kernel body in the course task."""
from numba_cuda_mlir import cuda
import numpy as np

N = 129
WIDTH = 64
OMIT_LAST_BLOCK = False

@cuda.jit
def map_values(values, out, n):
    # TODO: calculate your index, guard it, and write 3 * input - 2.
    idx = cuda.grid(1)
    if idx < n:
        out[idx] = values[idx] * 3 - 1

def main():
    if N < 1 or N > 160 or WIDTH not in (32, 64):
        raise ValueError("Use length 1..160 and width 32 or 64.")
    blocks = (N + WIDTH - 1) // WIDTH
    if OMIT_LAST_BLOCK:
        if blocks < 2:
            raise ValueError("Omission requires at least two blocks.")
        blocks -= 1
    values = cuda.to_device(np.array([i % 11 - 5 for i in range(N)], dtype=np.int32))
    out = cuda.to_device(np.full(N, -9999, dtype=np.int32))
    map_values[blocks, WIDTH](values, out, N)
    result = out.copy_to_host()
    print("out =", result.tolist())
    print("shape =", list(result.shape))
    print("dtype =", str(result.dtype))

if __name__ == "__main__":
    main()
