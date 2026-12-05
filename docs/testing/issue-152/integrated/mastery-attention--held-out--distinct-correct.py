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
    t = cuda.grid(1)
    if t < m*(w+1):
        row = t//(w+1)
        col = t%(w+1)
        maximum = 0.0
        total = 0.0
        numer = 0.0
        for j in range(n):
            if j <= pos[row]:
                score = 0.0
                for z in range(d):
                    score += data[row,z]*data[m+j,z]
                score /= scale_divisor
                newmax = score
                if total > 0.0 and maximum > score:
                    newmax = maximum
                factor = 0.0
                if total > 0.0:
                    factor = math.exp(float32(maximum-newmax))
                weight = math.exp(float32(score-newmax))
                total = total*factor+weight
                if col < w:
                    numer = numer*factor+weight*data[m+n+j,col]
                maximum = newmax
        if total > 0.0:
            if col < w:
                out[row,col] = numer/total
            else:
                out[row,col] = 1.0
        else:
            out[row,col] = 0.0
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
