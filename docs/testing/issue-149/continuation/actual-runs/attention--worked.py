import math
import numpy as np
from numba_cuda_mlir import cuda

from numba_cuda_mlir.types import float32

Q = [[1],[1]]
K = [[0],[1],[3]]
V = [[2,1],[4,-2],[8,5]]
POS = [2,-1]
M = 2
N = 3
D = 1
W = 2
SCALE = 1

@cuda.jit
def online(q,k,v,pos,out,m,n,d,w,scale):
    # LEARNER_BODY_BEGIN
    t = cuda.grid(1)
    if t < m*(w+1):
        row = t//(w+1)
        col = t%(w+1)
        maximum = 0.0
        denom = 0.0
        numer = 0.0
        for j in range(n):
            if j <= pos[row]:
                score = 0.0
                for z in range(d):
                    score += q[row,z]*k[j,z]
                score *= scale
                newmax = score
                if denom > 0.0 and maximum > score:
                    newmax = maximum
                factor = 0.0
                if denom > 0.0:
                    factor = math.exp(float32(maximum-newmax))
                weight = math.exp(float32(score-newmax))
                denom = denom*factor+weight
                if col < w:
                    numer = numer*factor+weight*v[j,col]
                maximum = newmax
        if denom > 0.0:
            if col < w:
                out[row,col] = numer/denom
            else:
                out[row,col] = 1.0
        else:
            out[row,col] = 0.0
    # LEARNER_BODY_END

assert 1 <= M <= 8 and 1 <= N <= 8 and 1 <= D <= 8 and 1 <= W <= 8
q = cuda.to_device(np.array(Q,dtype=np.float32))
k = cuda.to_device(np.array(K,dtype=np.float32))
v = cuda.to_device(np.array(V,dtype=np.float32))
pos = cuda.to_device(np.array(POS,dtype=np.int32))
out = cuda.to_device(np.full((M,W+1),-9999,dtype=np.float32))
online[(M*(W+1)+7)//8,8](q,k,v,pos,out,M,N,D,W,SCALE)
result = out.copy_to_host()
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
