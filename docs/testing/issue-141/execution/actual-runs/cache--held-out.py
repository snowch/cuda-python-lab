import numpy as np
from numba_cuda_mlir import cuda

VALUES = [3,-2,7,1,5,-4,9,2]
LEFT = [6,2,0,7,2]
RIGHT = [1,2,5,0,7]

@cuda.jit
def pair_sum(values, pairs, out, n):
    i = cuda.grid(1)
    if i < n:
        a = values[pairs[i]]
        b = values[pairs[n+i]]
        out[i] = a + b

n = len(LEFT)
assert 1 <= n <= 8 and len(RIGHT) == n
assert 1 <= len(VALUES) <= 16 and all(abs(v) <= 100 for v in VALUES)
assert all(0 <= i < len(VALUES) for i in LEFT + RIGHT)
values = cuda.to_device(np.array(VALUES, dtype=np.int32))
pairs = cuda.to_device(np.array(LEFT + RIGHT, dtype=np.int32))
out = cuda.to_device(np.full(n, -9999, dtype=np.int32))
pair_sum[(n+3)//4, 4](values, pairs, out, n)
result = out.copy_to_host()
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
