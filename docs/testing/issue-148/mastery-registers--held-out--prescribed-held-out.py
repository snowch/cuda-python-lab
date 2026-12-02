import numpy as np
from numba_cuda_mlir import cuda

TERMS = [[9,-4,2,1],[0,0,3,-2],[-1,-2,4,8],[5,6,-3,-4],[2,-8,7,-1]]

@cuda.jit
def combine(values, out, n):
    i = cuda.grid(1)
    if i < n:
        a = values[4*i]
        b = values[4*i+1]
        c = values[4*i+2]
        d = values[4*i+3]
        left = a + b
        right = c + d
        out[i] = left + right

n = len(TERMS)
assert 1 <= n <= 8
values = cuda.to_device(np.array(TERMS, dtype=np.int32).reshape(-1))
out = cuda.to_device(np.full(n, -9999, dtype=np.int32))
combine[1, 8](values, out, n)
result = out.copy_to_host()
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
