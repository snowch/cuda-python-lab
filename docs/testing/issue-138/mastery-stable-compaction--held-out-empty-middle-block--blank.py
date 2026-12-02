"""Independent practice: fill the blank kernel body in the course task."""
from numba_cuda_mlir import cuda
from numba_cuda_mlir.types import int32
import numpy as np

INPUT = [4,-1,5,5,1,9,7,8,2]
FLAGS = [1,0,1,1,0,0,0,0,1]


@cuda.jit
def local_scan(flags, local, totals, n):
    pass

@cuda.jit
def fixup(local, totals, prefix, n):
    pass

@cuda.jit
def scatter(values, flags, prefix, out, n):
    pass

def main():
    n = len(INPUT)
    if n == 0 or n != len(FLAGS):
        raise ValueError("Choose equal nonempty arrays.")
    if any(flag not in (0, 1) for flag in FLAGS):
        raise ValueError("Flags must be 0 or 1.")
    blocks = (n + 3) // 4
    values = cuda.to_device(np.array(INPUT, dtype=np.int32))
    flags = cuda.to_device(np.array(FLAGS, dtype=np.int32))
    local = cuda.to_device(np.full(n, -9999, dtype=np.int32))
    totals = cuda.to_device(np.full(blocks, -9999, dtype=np.int32))
    prefix = cuda.to_device(np.full(n, -9999, dtype=np.int32))
    out = cuda.to_device(np.full(n, -9999, dtype=np.int32))
    local_scan[blocks, 4](flags, local, totals, n)
    fixup[blocks, 4](local, totals, prefix, n)
    scatter[blocks, 4](values, flags, prefix, out, n)
    for name, device in (("local", local), ("totals", totals), ("prefix", prefix), ("out", out)):
        result = device.copy_to_host()
        print(name, "=", result.tolist())
        print(name + "_shape", "=", list(result.shape))
        print(name + "_dtype", "=", str(result.dtype))


if __name__ == "__main__":
    main()
