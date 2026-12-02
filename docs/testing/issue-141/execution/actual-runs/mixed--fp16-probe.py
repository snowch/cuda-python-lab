import numpy as np
from numba_cuda_mlir import cuda
from numba_cuda_mlir.types import float32

@cuda.jit
def widen(a, out, n):
    i = cuda.grid(1)
    if i < n:
        out[i] = float32(a[i])

a = cuda.to_device(np.array([1.00048828125, 2049.0, 2051.0], dtype=np.float16))
out = cuda.to_device(np.full(3, -9999, dtype=np.float32))
widen[1, 4](a, out, 3)
result = out.copy_to_host()
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
