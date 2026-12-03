import numpy as np
from numba_cuda_mlir import cuda

@cuda.jit
def sums(values, out):
    # LEARNER_BODY_BEGIN
    if cuda.grid(1) == 0:
        a = values[0] + values[1]
        b = a + values[2]
        c = b + values[3]
        out[0] = c + values[4]
        p = values[0] + values[1]
        q = values[2] + values[3]
        r = p + q
        out[1] = r + values[4]
    # LEARNER_BODY_END

values = cuda.to_device(np.array([5,-1,3,2,4], dtype=np.int32))
out = cuda.to_device(np.full(2, -9999, dtype=np.int32))
sums[1, 1](values, out)
result = out.copy_to_host()
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
