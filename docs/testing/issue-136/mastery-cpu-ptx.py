"""Optional compiler-only check of accepted worked kernels; no GPU launched."""
import hashlib, os
from pathlib import Path
import numba_cuda_mlir
from numba_cuda_mlir import cuda, tools, types
assert numba_cuda_mlir.__version__ == "0.6.0"
tools._cached_cc=(8,0) # same explicit CPU-only SM 8.0 target as check_native.py
base=Path("docs/curriculum-expansion")
vec=types.Array(types.int32,1,"C"); integer=types.int64
for lab,batch,kernel,args in [
    ("volume",2,"volume",(vec,vec,integer,integer,integer)),
    ("scatter",2,"scatter",(vec,vec,vec,integer,integer)),
    ("block-choice",3,"map_values",(vec,vec,integer)),
]:
    p=base/f"m3-batch-{batch}"/f"{lab}.py"; source=p.read_text()
    namespace={"__name__":"mastery_cpu_compile"}
    exec(compile(source,str(p),"exec"),namespace)
    ptx,_=cuda.compile_ptx(namespace[kernel].py_func,args,cc=(8,0))
    assert ".entry" in ptx
    print(lab,kernel,"source_sha256",hashlib.sha256(source.encode()).hexdigest(),"ptx_sha256",hashlib.sha256(ptx.encode()).hexdigest(),"entry verified")
    Path(os.environ["CUDA136_CPU_EVIDENCE"],lab+"-native-cross-compiled.ptx").write_text(ptx)
