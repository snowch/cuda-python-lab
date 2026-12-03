"""Optional native GEMM investigation. Not executed in staged/browser acceptance."""
import json
import os
import platform
import statistics
import subprocess
from importlib.metadata import version, PackageNotFoundError
import numpy as np
from numba import cuda, float32, config

T = 8

@cuda.jit
def naive(a, b, c):
    col, row = cuda.grid(2)
    if row < c.shape[0] and col < c.shape[1]:
        acc = float32(0)
        for k in range(a.shape[1]):
            acc += a[row, k] * b[k, col]
        c[row, col] = acc

@cuda.jit
def tiled(a, b, c):
    sa = cuda.shared.array((T, T), dtype=float32)
    sb = cuda.shared.array((T, T), dtype=float32)
    x, y = cuda.threadIdx.x, cuda.threadIdx.y
    row = cuda.blockIdx.y * T + y
    col = cuda.blockIdx.x * T + x
    acc = float32(0)
    for base in range(0, a.shape[1], T):
        sa[y, x] = float32(0)
        sb[y, x] = float32(0)
        if row < a.shape[0] and base + x < a.shape[1]:
            sa[y, x] = a[row, base + x]
        if base + y < b.shape[0] and col < b.shape[1]:
            sb[y, x] = b[base + y, col]
        cuda.syncthreads()
        for k in range(T):
            acc += sa[y, k] * sb[k, x]
        cuda.syncthreads()
    if row < c.shape[0] and col < c.shape[1]:
        c[row, col] = acc

def command(args):
    try:
        r = subprocess.run(args, capture_output=True, text=True, timeout=10)
        return {"status": r.returncode, "stdout": r.stdout, "stderr": r.stderr}
    except (OSError, subprocess.TimeoutExpired) as exc:
        return {"unavailable": str(exc)}

def package(name):
    try:
        return version(name)
    except PackageNotFoundError:
        return "unavailable"

def verify(got, reference):
    if got.shape != reference.shape or got.dtype != np.float32:
        raise AssertionError("shape or dtype mismatch")
    np.testing.assert_allclose(got, reference, rtol=1e-4, atol=1e-4)
    return float(np.max(np.abs(got.astype(np.float64) - reference)))

def describe(samples):
    return {"samples_ms": samples, "median_ms": statistics.median(samples),
            "min_ms": min(samples), "max_ms": max(samples)}

def main():
    if config.ENABLE_CUDASIM or not cuda.is_available():
        raise SystemExit("Native CUDA GPU required; no simulator timing")
    gpu = cuda.get_current_device()
    # Awkward sizes force partial M, N and K tiles. FP32 input/output;
    # explicit FP32 accumulators in both Numba kernels.
    m, k, n = 127, 131, 113
    rng = np.random.default_rng(149)
    a = rng.uniform(-1, 1, (m, k)).astype(np.float32)
    b = rng.uniform(-1, 1, (k, n)).astype(np.float32)
    reference = a.astype(np.float64) @ b.astype(np.float64)
    da, db = cuda.to_device(a), cuda.to_device(b)
    dc = cuda.device_array((m, n), dtype=np.float32)
    grid = ((n + T - 1)//T, (m + T - 1)//T)
    kernels = {"naive": naive, "tiled": tiled}
    errors = {}
    samples = {name: [] for name in kernels}
    for name, kernel in kernels.items():
        kernel[grid, (T,T)](da, db, dc)
        cuda.synchronize()
        errors[name] = verify(dc.copy_to_host(), reference)
        for _ in range(5):
            kernel[grid, (T,T)](da, db, dc)
        cuda.synchronize()
    for repeat in range(20):
        names = list(kernels) if repeat % 2 == 0 else list(reversed(kernels))
        for name in names:
            start, stop = cuda.event(timing=True), cuda.event(timing=True)
            start.record()
            kernels[name][grid, (T,T)](da, db, dc)
            stop.record()
            stop.synchronize()
            samples[name].append(float(cuda.event_elapsed_time(start, stop)))
    library = {"status": "unavailable"}
    try:
        import torch
    except ImportError as exc:
        library["reason"] = str(exc)
    else:
        if torch.cuda.is_available():
            torch.cuda.set_device(cuda.get_current_device().id)
            torch.backends.cuda.matmul.allow_tf32 = False
            torch.set_float32_matmul_precision("highest")
            ta = torch.from_numpy(a).to("cuda")
            tb = torch.from_numpy(b).to("cuda")
            tc = torch.empty((m,n),dtype=torch.float32,device="cuda")
            torch.mm(ta,tb,out=tc)
            torch.cuda.synchronize()
            err = verify(tc.cpu().numpy(),reference)
            for _ in range(5):
                torch.mm(ta,tb,out=tc)
            torch.cuda.synchronize()
            ts = []
            for _ in range(20):
                start,stop=torch.cuda.Event(enable_timing=True),torch.cuda.Event(enable_timing=True)
                start.record()
                torch.mm(ta,tb,out=tc)
                stop.record()
                stop.synchronize()
                ts.append(float(start.elapsed_time(stop)))
            library={"status":"executed","torch":torch.__version__,
                     "torch_cuda":torch.version.cuda,"max_abs_error":err,
                     "timing":describe(ts),"TF32":False,
                     "note":"Separate library phase, not interleaved with Numba; device event boundary around mm, preallocated arrays."}
        else:
            library["reason"]="Torch CUDA unavailable"
    print(json.dumps({
        "platform":platform.platform(),"python":platform.python_version(),
        "packages":{n:package(n) for n in ["numpy","numba","numba-cuda","cuda-python","cuda-bindings","torch"]},
        "gpu":str(gpu.name),"compute_capability":gpu.compute_capability,
        "driver":command(["nvidia-smi"]),"toolkit":command(["nvcc","--version"]),
        "jetson":command(["cat","/etc/nv_tegra_release"]),
        "cuda_visible_devices":os.environ.get("CUDA_VISIBLE_DEVICES"),
        "shape":[m,k,n],"dtype":"float32","seed":149,"tile":T,
        "useful_flops":2*m*k*n,"warmup":5,"repetitions":20,
        "max_abs_error":errors,"timings":{n:describe(s) for n,s in samples.items()},
        "library":library,
        "boundary":"device events around preallocated device-resident computation; excludes allocation, copies and correctness; padding adds work to tiled variant; no DRAM byte measurement",
    },indent=2))

if __name__ == "__main__":
    main()
