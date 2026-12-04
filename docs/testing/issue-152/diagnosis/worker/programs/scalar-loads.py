import numpy as np
from numba_cuda_mlir import cuda
from numba_cuda_mlir.types import float32
@cuda.jit
def probe(out,a,b,c,d,e,f):
    i = cuda.grid(1)
    if i == 0:
        out[0] = a
        out[1] = b
        out[2] = c
        out[3] = d
        out[4] = e
        out[5] = f
        out[6] = a+b+c+d+e+f
        out[7] = 1 if f == 7 else 0
result = cuda.to_device(np.full(8,-99,dtype=np.int64))
probe[1,1](result,2,3,4,5,6,7)
print("out =",result.copy_to_host().tolist())
