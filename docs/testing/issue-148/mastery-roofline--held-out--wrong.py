import numpy as np
from numba_cuda_mlir import cuda

VALUES = [-3,2,5,0,-1]
STEPS = 5

@cuda.jit
def repeat(values, out, n, steps):
    i = cuda.grid(1)
    if i < n:
        x = values[i]
        for j in range(steps):
            x = 2.0 * x + 0.0
        out[i] = x

n = len(VALUES)
assert 1 <= n <= 8 and 1 <= STEPS <= 8
values = cuda.to_device(np.array(VALUES, dtype=np.float32))
out = cuda.to_device(np.full(n, -9999, dtype=np.float32))
repeat[1, 8](values, out, n, STEPS)
result = out.copy_to_host()
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
