import math
import numpy as np
from numba_cuda_mlir import cuda

A = [[-2,0,2,-1,1],[-1,1,-2,0,2],[0,2,-1,1,-2]]
B = [[-3,-2,-1,0,1],[-1,0,1,2,3],[1,2,3,-3,-2],[3,-3,-2,-1,0],[-2,-1,0,1,2]]
M = 3
K = 5
N = 5

@cuda.jit
def gemm(a,b,out,m,kdim,n):
    # LEARNER_BODY_BEGIN
    t = cuda.grid(1)
    pairs = (n+1)//2
    if t < m*pairs:
        row = t//pairs
        col = 2*(t%pairs)
        left = 0.0
        right = 0.0
        for k in range(kdim):
            cached = a[row,k]
            left += cached*b[k,col]
            if col+1 < n:
                right += cached*b[k,col+1]
        out[row,col] = left
        if col+1 < n:
            out[row,col+1] = right
    # LEARNER_BODY_END

assert 1 <= M <= 8 and 1 <= K <= 8 and 1 <= N <= 8
a = cuda.to_device(np.array(A,dtype=np.float32))
b = cuda.to_device(np.array(B,dtype=np.float32))
out = cuda.to_device(np.full((M,N),-9999,dtype=np.float32))
gemm[(M*((N+1)//2)+7)//8,8](a,b,out,M,K,N)
result = out.copy_to_host()
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
