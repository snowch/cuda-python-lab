import math
import numpy as np
from numba_cuda_mlir import cuda

A = [[-2,0,2],[-1,1,-2]]
B = [[-3,-2,-1],[-1,0,1],[1,2,3]]
M = 2
K = 3
N = 3

@cuda.jit
def gemm(a,b,out,m,kdim,n):
    # LEARNER_BODY_BEGIN
    t = cuda.grid(1)
    if t < m*n:
        row = t//n
        col = t%n
        acc = 0.0
        for k in range(kdim):
            acc += a[row,k]*b[k,col]
        out[row,col] = acc
    # LEARNER_BODY_END

assert 1 <= M <= 8 and 1 <= K <= 8 and 1 <= N <= 8
a = cuda.to_device(np.array(A,dtype=np.float32))
b = cuda.to_device(np.array(B,dtype=np.float32))
out = cuda.to_device(np.full((M,N),-9999,dtype=np.float32))
gemm[(M*N+7)//8,8](a,b,out,M,K,N)
result = out.copy_to_host()
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
