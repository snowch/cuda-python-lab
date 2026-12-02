"""Extra compiler-only check of the accepted mastery worked kernels; no launch."""
import hashlib
from pathlib import Path
import numba_cuda_mlir
from numba_cuda_mlir import cuda, tools, types

assert numba_cuda_mlir.__version__ == "0.6.0"
# Same explicit test-only SM 8.0 capability fixture as scripts/check_native.py.
tools._cached_cc = (8, 0)
base = Path("docs/curriculum-expansion/m3-batch-1")
matrix = types.Array(types.int32, 2, "C")
vector = types.Array(types.int32, 1, "C")
for lab, specs in [
    ("rectangular", [("kernel", (matrix, matrix, types.int64, types.int64))]),
    ("adversarial", [("double", (vector, vector, types.int64)), ("count_visits", (vector, types.int64))]),
]:
    path = base / (lab + ".py")
    source = path.read_text()
    namespace = {"__name__": "mastery_cpu_compile"}
    exec(compile(source, str(path), "exec"), namespace)
    for name, signature in specs:
        ptx, _ = cuda.compile_ptx(namespace[name].py_func, signature, cc=(8, 0))
        assert ".entry" in ptx
        print(lab, name, "source_sha256", hashlib.sha256(source.encode()).hexdigest(),
              "ptx_sha256", hashlib.sha256(ptx.encode()).hexdigest(), "PTX entry verified")
        Path("/tmp/134-final-evidence", lab + "-" + name + "-native-cross-compiled.ptx").write_text(ptx)
