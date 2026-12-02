import math
import numpy as np
from numba_cuda_mlir import cuda

A = [[1,2,3],[-1,0,2]]
B = [[2,1],[0,3],[4,-2]]
C = [[5,1],[2,-3]]
M = 2
K = 3
N = 2

@cuda.jit
def mma_scalar(a, b, c, out, m, kdim, n):
    # LEARNER_BODY_BEGIN
    i = cuda.grid(1)
    if i < m * n:
        row = i // n
        col = i % n
        acc = c[row, col]
        for k in range(kdim):
            acc += a[row, k] * b[k, col]
        out[row, col] = acc
    # LEARNER_BODY_END

assert 1 <= M <= 8 and 1 <= K <= 8 and 1 <= N <= 8
a = cuda.to_device(np.array(A, dtype=np.float32))
b = cuda.to_device(np.array(B, dtype=np.float32))
c = cuda.to_device(np.array(C, dtype=np.float32))
out = cuda.to_device(np.full((M, N), -9999, dtype=np.float32))
mma_scalar[(M*N+7)//8, 8](a, b, c, out, M, K, N)
result = out.copy_to_host()
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
