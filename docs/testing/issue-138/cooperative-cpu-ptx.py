"""Compile the five accepted cooperative kernels on CPU; no GPU launch."""
import hashlib, os
from pathlib import Path
import numba_cuda_mlir
from numba_cuda_mlir import cuda, tools, types
assert numba_cuda_mlir.__version__ == "0.6.0"
tools._cached_cc=(8,0)
base=Path("docs/curriculum-expansion/m3-batch-1")
vec=types.Array(types.int32,1,"C")
integer=types.int64
for lab,kernel,args in [
 ("hierarchical-reduction","block_sum",(vec,vec,integer)),
 ("hierarchical-reduction","combine",(vec,vec,integer)),
 ("stable-compaction","local_scan",(vec,vec,vec,integer)),
 ("stable-compaction","fixup",(vec,vec,vec,integer)),
 ("stable-compaction","scatter",(vec,vec,vec,vec,integer)),
]:
 p=base/(lab+".py");source=p.read_text()
 namespace={"__name__":"cooperative_cpu_compile"}
 exec(compile(source,str(p),"exec"),namespace)
 ptx,_=cuda.compile_ptx(namespace[kernel].py_func,args,cc=(8,0))
 assert ".entry" in ptx
 print(lab,kernel,"source_sha256",hashlib.sha256(source.encode()).hexdigest(),"ptx_sha256",hashlib.sha256(ptx.encode()).hexdigest(),"entry verified")
 Path(os.environ["CUDA138_EVIDENCE"],kernel+"-native-cross-compiled.ptx").write_text(ptx)
