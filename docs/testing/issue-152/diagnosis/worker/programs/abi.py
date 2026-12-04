import numpy as np
from numba_cuda_mlir import cuda
from numba_cuda_mlir.types import float32
@cuda.jit
def probe(input,out,i64,i32,f32,f64):
    i = cuda.grid(1)
    if i < 2:
        out[i,0] = float32(i64)
        out[i,1] = float32(i32)
        out[i,2] = f32
        out[i,3] = float32(f64)
        out[i,4] = i64 + 2
        out[i,5] = i32 + 2
        out[i,6] = f32 + 2
        out[i,7] = f64 + 2
        out[i,8] = 1.0 if i64 == 7 else 0.0
        out[i,9] = i64 % 3
        out[i,10] = input[i] * i64
        out[i,11] = input[i] / i64
        out[i,12] = input[i] / i32
        out[i,13] = input[i] / f32
        out[i,14] = input[i] / f64
data = cuda.to_device(np.array([7.0,14.0],dtype=np.float32))
result = cuda.to_device(np.full((2,15),-99,dtype=np.float32))
probe[1,2](data,result,7,np.int32(7),np.float32(7),7.0)
print("out =",result.copy_to_host().tolist())
