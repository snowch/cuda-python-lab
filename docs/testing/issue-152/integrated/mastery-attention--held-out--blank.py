import math
import numpy as np
from numba_cuda_mlir import cuda

from numba_cuda_mlir.types import float32

Q = [[2,2,2,2],[-2,-2,-2,-2],[0,0,0,0]]
K = [[1,0,0,0],[-1,0,0,0],[2,0,0,0]]
V = [[1,2,3],[-2,4,0],[7,0,-1]]
POS = [2,1,-1]
M = 3
N = 3
D = 4
W = 3
SCALE_DIVISOR = 2

@cuda.jit
def online(data,pos,out,m,n,d,w,scale_divisor):
    # LEARNER_BODY_BEGIN
    # Write the bounded kernel here.
    pass
    # LEARNER_BODY_END

assert 1 <= M <= 8 and 1 <= N <= 8 and 1 <= D <= 8 and 1 <= W <= 8
packed = np.zeros((M+2*N,max(D,W)),dtype=np.float32)
packed[:M,:D] = Q
packed[M:M+N,:D] = K
packed[M+N:,:W] = V
data = cuda.to_device(packed)
pos = cuda.to_device(np.array(POS,dtype=np.int32))
out = cuda.to_device(np.full((M,W+1),-9999,dtype=np.float32))
online[(M*(W+1)+7)//8,8](data,pos,out,M,N,D,W,np.float32(SCALE_DIVISOR))
result = out.copy_to_host()
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
