import numpy as np
from numba_cuda_mlir import cuda

A = [8,-4,0,3,1]
B = [-7,6,2]

@cuda.jit
def transform(values, out, n):
    i = cuda.grid(1)
    if i < n:
        out[i] = values[i] + values[i] + 1

n = len(A)
assert 1 <= n <= 8 and 1 <= len(B) <= 8
a = cuda.to_device(np.array(A, dtype=np.int32))
b = cuda.to_device(np.array(B, dtype=np.int32))
oa = cuda.to_device(np.full(n, -9999, dtype=np.int32))
ob = cuda.to_device(np.full(len(B), -9999, dtype=np.int32))
transform[1, 8](b, ob, len(B))
transform[1, 8](a, oa, n)
result = np.concatenate((oa.copy_to_host(), ob.copy_to_host()))
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
