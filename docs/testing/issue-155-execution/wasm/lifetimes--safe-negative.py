import numpy as np
from numba_cuda_mlir import cuda

@cuda.jit
def transform(values, out):
    # LEARNER_BODY_BEGIN
    i = cuda.grid(1)
    if i < 4:
        out[i] = values[i] + 1
    # LEARNER_BODY_END

a = cuda.to_device(np.array([1,2,3,4], dtype=np.int32))
b = cuda.to_device(np.array([-1,0,5,6], dtype=np.int32))
out = cuda.to_device(np.full(4, -9999, dtype=np.int32))
transform[1, 4](a, out)
first = out.copy_to_host()
transform[1, 4](b, out)
second = out.copy_to_host()
result = np.stack((first, second))
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
