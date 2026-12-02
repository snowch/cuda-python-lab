import numpy as np
from numba_cuda_mlir import cuda

@cuda.jit
def operation(out):
    lane = cuda.threadIdx.x
    out[lane] = cuda.ballot_sync(0xffffffff, lane < 4)

out = cuda.to_device(np.full(32, -9999, dtype=np.int32))
operation[1, 32](out)
result = out.copy_to_host()
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
