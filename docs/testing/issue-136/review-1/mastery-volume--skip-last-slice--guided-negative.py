"""Course practice: read the selected task and predict before Run."""
from numba_cuda_mlir import cuda
import numpy as np

SHAPE = [3,2,5]
INPUT = [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29]


@cuda.jit
def volume(values, out, depth, height, width):
    x, y, z = cuda.grid(3)
    if x < width and y < height and z < depth - 1:
        i = (z * height + y) * width + x
        out[i] = values[i] + 100 * z + 10 * y + x


def main():
    depth, height, width = SHAPE
    n = depth * height * width
    if depth < 1 or height < 1 or width < 1 or len(INPUT) != n:
        raise ValueError("Use a nonempty volume with exactly depth*height*width values.")
    values = cuda.to_device(np.array(INPUT, dtype=np.int32))
    out = cuda.to_device(np.full(n, -9999, dtype=np.int32))
    threads = (2, 2, 2)
    blocks = ((width + 1) // 2, (height + 1) // 2, (depth + 1) // 2)
    volume[blocks, threads](values, out, depth, height, width)
    result = out.copy_to_host()
    print("out =", result.tolist())
    print("shape =", list(result.shape))
    print("dtype =", str(result.dtype))
    print("logical_shape =", SHAPE)


if __name__ == "__main__":
    main()
