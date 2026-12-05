import math
import numpy as np
from numba_cuda_mlir import cuda

ASSIGNMENTS = [3,3,0,3,2,3,3]
E = 4
N = len(ASSIGNMENTS)

@cuda.jit
def count_experts(a,counts,n,e):
    expert = cuda.grid(1)
    if expert < e:
        count = 0
        for j in range(n):
            if a[j] == expert:
                count += 1
        counts[expert] = count

@cuda.jit
def prefix(counts,starts,e):
    expert = cuda.grid(1)
    if expert < e:
        start = 0
        for j in range(expert):
            start += counts[j]
        starts[expert] = start

@cuda.jit
def scatter(a,starts,out,n):
    # LEARNER_BODY_BEGIN
    i = cuda.grid(1)
    if i < n:
        expert = a[i]
        rank = 0
        for j in range(i):
            if a[j] == expert:
                rank += 1
        destination = starts[expert]+rank
        out[destination] = i
    # LEARNER_BODY_END

assert 1 <= N <= 16 and 1 <= E <= 8
a = cuda.to_device(np.array(ASSIGNMENTS,dtype=np.int32))
counts = cuda.to_device(np.full(E,-9999,dtype=np.int32))
starts = cuda.to_device(np.full(E,-9999,dtype=np.int32))
out = cuda.to_device(np.full(N,-9999,dtype=np.int32))
count_experts[1,8](a,counts,N,E)
prefix[1,8](counts,starts,E)
scatter[(N+7)//8,8](a,starts,out,N)
result = out.copy_to_host()
count_result = counts.copy_to_host()
start_result = starts.copy_to_host()
print("out =",result.tolist())
print("shape =",list(result.shape))
print("dtype =",str(result.dtype))
print("counts =",count_result.tolist())
print("counts_shape =",list(count_result.shape))
print("counts_dtype =",str(count_result.dtype))
print("starts =",start_result.tolist())
print("starts_shape =",list(start_result.shape))
print("starts_dtype =",str(start_result.dtype))
