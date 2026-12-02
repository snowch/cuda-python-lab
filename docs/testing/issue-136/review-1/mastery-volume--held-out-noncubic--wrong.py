"""Independent practice: fill the blank kernel body in the course task."""
from numba_cuda_mlir import cuda
import numpy as np

SHAPE = [2,3,2]
INPUT = [-5,1,0,4,9,-3,7,0,2,1,-8,3]


@cuda.jit
def volume(values, out, depth, height, width):
    col, row, sl = cuda.grid(3)
    if col < width and row < height and sl < depth:
        flat = (sl * height + row) * width + col
        out[flat] = values[flat] + col + 10 * row + 100 * sl + 1

def main():
    depth, height, width = SHAPE
    n = depth * height * width
    if depth < 1 or height < 1 or width < 1 or len(INPUT) != n:
        raise ValueError("Use a nonempty volume with exactly depth*height*width values.")
    values = cuda.to_device(np.array(INPUT, dtype=np.int32))
    out = cuda.to_device(np.full(n, -9999, dtype=np.int32))
    threads = (1, 2, 2)
    blocks = (2, 2, 1)
    volume[blocks, threads](values, out, depth, height, width)
    result = out.copy_to_host()
    print("out =", result.tolist())
    print("shape =", list(result.shape))
    print("dtype =", str(result.dtype))
    print("logical_shape =", SHAPE)


if __name__ == "__main__":
    main()
