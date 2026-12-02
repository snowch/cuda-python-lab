import numpy as np
from numba_cuda_mlir import cuda

VALUES = [-2,6,4,9]
MASK = 10

@cuda.jit
def aggregate(values, out, mask):
    if cuda.grid(1) == 0:
        total = 0
        positive = 0
        for i in range(4):
            if (mask & (1 << i)) != 0:
                if values[i] > 0:
                    positive += 1
                total = total + values[i]
        out[0] = total
        out[1] = positive

n = len(VALUES)
assert n == 4 and 1 <= MASK <= 15
values = cuda.to_device(np.array(VALUES, dtype=np.int32))
out = cuda.to_device(np.full(2, -9999, dtype=np.int32))
aggregate[1, 1](values, out, MASK)
result = out.copy_to_host()
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
