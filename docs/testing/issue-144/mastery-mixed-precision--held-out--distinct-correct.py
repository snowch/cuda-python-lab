import numpy as np
from numba_cuda_mlir import cuda

A = [-2049,1.00146484375,5.960464477539063e-8,2.9802322387695312e-8,65504]
B = [2048,-1,-5.960464477539063e-8,0,-65504]
ROUNDED = True

@cuda.jit
def add(a, b, out, n):
    i = cuda.grid(1)
    if i < n:
        x = a[i]
        y = b[i]
        out[i] = x + y

n = len(A)
assert 1 <= n <= 8 and len(B) == n
assert all(np.isfinite(v) and abs(v) <= 65504 for v in A+B)
a = np.array(A, dtype=np.float32)
b = np.array(B, dtype=np.float32)
if ROUNDED:
    # Host quantization, device arrays remain FP32.
    a = a.astype(np.float16).astype(np.float32)
    b = b.astype(np.float16).astype(np.float32)
da, db = cuda.to_device(a), cuda.to_device(b)
out = cuda.to_device(np.full(n, -9999, dtype=np.float32))
add[(n+3)//4, 4](da, db, out, n)
result = out.copy_to_host()
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
