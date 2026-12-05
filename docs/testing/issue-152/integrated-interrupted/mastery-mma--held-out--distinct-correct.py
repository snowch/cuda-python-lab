import math
import numpy as np
from numba_cuda_mlir import cuda

A = [[2,-1],[3,2],[0,4]]
B = [[1,2,-1],[3,0,2]]
C = [[1,0,2],[-1,3,0],[4,0,1]]
M = 3
K = 2
N = 3

@cuda.jit
def mma_scalar(a, b, out, m, kdim, n):
    # LEARNER_BODY_BEGIN
    i = cuda.grid(1)
    if i < m * n:
        row = i // n
        col = i % n
        total = out[row, col]
        for k in range(kdim):
            total += a[row, k] * b[k, col]
        out[row, col] = total
    # LEARNER_BODY_END

assert 1 <= M <= 8 and 1 <= K <= 8 and 1 <= N <= 8
a = cuda.to_device(np.array(A, dtype=np.float32))
b = cuda.to_device(np.array(B, dtype=np.float32))
out = cuda.to_device(np.array(C, dtype=np.float32))
mma_scalar[(M*N+7)//8, 8](a, b, out, M, K, N)
result = out.copy_to_host()
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
