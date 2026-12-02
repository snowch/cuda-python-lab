import numpy as np
from numba_cuda_mlir import cuda

TERMS = [[3,0,-1,8,4],[-4,1,2,3,-2],[2,4,5,-1,-2],[6,-5,0,2,3]]
TREE = False

@cuda.jit
def packed_sum(values, out, n, tree):
    i = cuda.grid(1)
    if i < n:
        if tree:
            left = values[i] + values[n+i]
            right = values[2*n+i] + values[3*n+i]
            out[i] = left + right
        else:
            x = values[i] + values[n+i]
            y = x + values[2*n+i]
            out[i] = y - values[3*n+i]

n = len(TERMS[0])
assert 1 <= n <= 8 and len(TERMS) == 4
assert all(len(v) == n for v in TERMS)
assert all(abs(x) <= 100 for v in TERMS for x in v)
# Four consecutive groups, each of length n.
device = cuda.to_device(np.array(TERMS, dtype=np.int32).reshape(-1))
out = cuda.to_device(np.full(n, -9999, dtype=np.int32))
packed_sum[(n+3)//4, 4](device, out, n, TREE)
result = out.copy_to_host()
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
