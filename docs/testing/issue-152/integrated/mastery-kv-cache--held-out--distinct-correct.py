import math
import numpy as np
from numba_cuda_mlir import cuda

from numba_cuda_mlir.types import float32

Q = [[-1,0,1,-1],[0,1,-1,0],[1,-1,0,1],[-1,0,1,-1],[0,1,-1,0],[1,-1,0,1]]
K_CACHE = [[-2,-1,0,1],[0,1,2,-2],[2,-2,-1,0],[0,0,0,0],[-1,0,1,2],[1,2,-2,-1],[-2,-1,0,1],[0,0,0,0],[0,1,2,-2],[2,-2,-1,0],[-1,0,1,2],[0,0,0,0]]
V_CACHE = [[0,-1,-2,-3],[2,1,0,-1],[4,3,2,1],[0,0,0,0],[4,3,2,1],[6,5,4,3],[8,7,6,5],[0,0,0,0],[8,7,6,5],[10,9,8,7],[12,11,10,9],[0,0,0,0]]
LENGTH = 3
CAPACITY = 4
H = 6
G = 3
D = 4
SCALE_DIVISOR = 2

@cuda.jit
def decode(data,out,length,capacity,h,g,d,scale_divisor):
    # LEARNER_BODY_BEGIN
    t = cuda.grid(1)
    if t < h*d:
        head = t//d
        col = t%d
        group = head//(h//g)
        base = group*capacity
        maximum = 0.0
        total = 0.0
        numer = 0.0
        for j in range(length):
            score = 0.0
            for z in range(d):
                score += data[head,z]*data[h+base+j,z]
            score /= scale_divisor
            newmax = score
            if total > 0.0 and maximum > score:
                newmax = maximum
            factor = 0.0
            if total > 0.0:
                factor = math.exp(float32(maximum-newmax))
            weight = math.exp(float32(score-newmax))
            total = total*factor+weight
            numer = numer*factor+weight*data[h+g*capacity+base+j,col]
            maximum = newmax
        out[head,col] = numer/total
    # LEARNER_BODY_END

assert 1 <= LENGTH <= CAPACITY <= 8 and 1 <= G <= H <= 8 and H%G == 0 and 1 <= D <= 8
packed = np.zeros((H+2*G*CAPACITY,D),dtype=np.float32)
packed[:H,:] = Q
packed[H:H+G*CAPACITY,:] = K_CACHE
packed[H+G*CAPACITY:,:] = V_CACHE
data = cuda.to_device(packed)
out = cuda.to_device(np.full((H,D),-9999,dtype=np.float32))
decode[(H*D+7)//8,8](data,out,LENGTH,CAPACITY,H,G,D,np.float32(SCALE_DIVISOR))
result = out.copy_to_host()
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
