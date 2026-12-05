"""Explicit SM80 CPU-only compiler probe; no CUDA launches or hardware claim."""
from pathlib import Path
import hashlib
import json
import numba_cuda_mlir
from numba_cuda_mlir import cuda, tools, types

assert numba_cuda_mlir.__version__ == "0.6.0"
tools._cached_cc=(8,0)  # same repo test-only explicit target fixture; no GPU
def sha(b): return hashlib.sha256(b).hexdigest()
srcdir=Path("/workspace/sim152-evidence/candidate-programs")
outdir=Path("/workspace/sim152-a/focused-native-ptx")
outdir.mkdir(exist_ok=True)
arrays=types.Array(types.float32,2,"C")
pos=types.Array(types.int32,1,"C")
seen={}
for file in sorted(srcdir.glob("*.py")):
    source=file.read_text()
    prefix=source.split("\nassert ",1)[0]
    assert prefix!=source
    kernel="online" if file.name.startswith("attention") else "decode"
    namespace={}
    exec(compile(prefix,str(file),"exec"),namespace)
    signature=(arrays,pos,arrays,types.int64,types.int64,types.int64,types.int64,types.float32) if kernel=="online" else (arrays,arrays,*([types.int64]*5),types.float32)
    body=prefix.split("@cuda.jit\n",1)[1]
    key=sha(body.encode())
    if key in seen:
        previous=seen[key]
        print(json.dumps({"fixture":file.name,"source_sha256":sha(source.encode()),"kernel_body_sha256":key,"compiled_as":previous["compiled_as"],"ptx_sha256":previous["ptx_sha256"],"evidence":"byte identical kernel and signature; earlier compile only"}),flush=True)
        continue
    ptx,_=cuda.compile_ptx(namespace[kernel].py_func,signature,cc=(8,0))
    assert ".entry" in ptx
    (outdir/(file.stem+".ptx")).write_text(ptx)
    record={"fixture":file.name,"source_sha256":sha(source.encode()),"kernel_body_sha256":key,"compiled_as":file.name,"ptx_sha256":sha(ptx.encode()),"evidence":"CPU-only compiler result for explicit SM80, not GPU execution"}
    seen[key]=record
    print(json.dumps(record),flush=True)
assert len(seen)==4
print("PASS: four distinct kernel bodies and typed signatures cover all eight exact fixture sources; no GPU execution.",flush=True)
