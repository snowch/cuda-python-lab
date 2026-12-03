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
SCALE_DIVISOR = 1

@cuda.jit
def online(data,pos,out,m,n,d,w,scale_divisor):
    # LEARNER_BODY_BEGIN
    t = cuda.grid(1)
    if t < m*(w+1):
        row = t//(w+1)
        col = t%(w+1)
        if col == 0:
            out[row,col] = pos[row]
            out[row,col+w+1] = data[row,0]+10*data[m+n-1,0]+100*data[m+2*n-1,w-1]
        elif col == 1:
            count = 0
            total = 0.0
            for j in range(n):
                if j <= pos[row]:
                    count += 1
                    for z in range(d):
                        total += data[row,z]*data[m+j,z]
            out[row,col] = count
            out[row,col+w+1] = total/scale_divisor
        else:
            out[row,col] = math.exp(float32(data[m+1,0]-data[m+n-1,0]))
            out[row,col+w+1] = math.exp(float32(data[row,0]-data[m+1,0]))
    # LEARNER_BODY_END

assert 1 <= M <= 8 and 1 <= N <= 8 and 1 <= D <= 8 and 1 <= W <= 8
packed = np.zeros((M+2*N,max(D,W)),dtype=np.float32)
packed[:M,:D] = Q
packed[M:M+N,:D] = K
packed[M+N:,:W] = V
data = cuda.to_device(packed)
pos = cuda.to_device(np.array(POS,dtype=np.int32))
out = cuda.to_device(np.full((M,2*(W+1)),-9999,dtype=np.float32))
online[(M*(W+1)+7)//8,8](data,pos,out,M,N,D,W,SCALE_DIVISOR)
result = out.copy_to_host()
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
