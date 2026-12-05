import numpy as np
import math
from numba_cuda_mlir import cuda
from numba_cuda_mlir.types import float32
@cuda.jit
def probe(input, out, divisor):
    i = cuda.grid(1)
    if i < 5:
        x = input[i]
        out[i,0] = x
        out[i,1] = math.exp(float32(x))
        y = 0.0
        y += x
        out[i,2] = y
        y /= divisor
        out[i,3] = y
        out[i,4] = math.exp(float32(y))
        out[i,5] = float32(x-x)
        out[i,6] = math.exp(float32(x-x))
        out[i,7] = 1.0 / divisor
        out[i,8] = float32(x) / float32(divisor)
        out[i,9] = float32(x) / float32(1.0)
data = cuda.to_device(np.array([-2,-1,0,1,2], dtype=np.float32))
result = cuda.to_device(np.full((5,10),-9999,dtype=np.float32))
probe[1,8](data,result,1)
print("out =",result.copy_to_host().tolist())
