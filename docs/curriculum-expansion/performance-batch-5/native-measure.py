"""Optional native GPU experiment; not a browser script or an executed result.
Run with an installed NVIDIA driver and supported numba.cuda / numba-cuda.
No packages are installed by this script. Refuses simulator mode.
"""
import json
import os
import platform
import statistics
import time
import importlib.metadata
from pathlib import Path
import subprocess

import numpy as np
import numba
from numba import cuda


@cuda.jit
def chain(values, out):
    i = cuda.grid(1)
    if i < out.size:
        j = 4 * i
        out[i] = ((values[j] + values[j+1]) + values[j+2]) + values[j+3]


@cuda.jit
def independent(values, out):
    i = cuda.grid(1)
    if i < out.size:
        j = 4 * i
        out[i] = (values[j] + values[j+1]) + (values[j+2] + values[j+3])


@cuda.jit
def transform(values, out):
    i = cuda.grid(1)
    if i < out.size:
        out[i] = 2 * values[i] + 1


def summary(samples):
    return {"raw_ms": samples, "median_ms": statistics.median(samples),
            "min_ms": min(samples), "max_ms": max(samples)}


def capture_command(*args):
    try:
        proc = subprocess.run(args, capture_output=True, text=True, timeout=5, check=False)
        return {"command": list(args), "exit_code": proc.returncode,
                "stdout": proc.stdout.strip(), "stderr": proc.stderr.strip()}
    except (OSError, subprocess.TimeoutExpired) as exc:
        return {"command": list(args), "unavailable": str(exc)}


def package_version(name):
    try:
        return importlib.metadata.version(name)
    except importlib.metadata.PackageNotFoundError:
        return "not installed"


def optional_version(call):
    try:
        value = call()
        return list(value) if isinstance(value, tuple) else value
    except Exception as exc:
        return {"unavailable": type(exc).__name__ + ": " + str(exc)}


def environment():
    def driver_version():
        from numba.cuda.cudadrv.driver import driver
        return driver.get_version()

    def runtime_version():
        from numba.cuda.cudadrv.runtime import runtime
        return runtime.get_version()

    return {"python": platform.python_version(), "numpy": np.__version__,
            "numba": numba.__version__,
            "packages": {name: package_version(name) for name in
                         ("numba-cuda", "cuda-python", "cuda-bindings", "cuda-core")},
            "cuda_driver_api_version": optional_version(driver_version),
            "cuda_runtime_version": optional_version(runtime_version),
            "nvcc": capture_command("nvcc", "--version"),
            "nvidia_smi": capture_command("nvidia-smi"),
            "jetson_release": optional_version(
                lambda: Path("/etc/nv_tegra_release").read_text().strip())}


def main():
    if os.getenv("NUMBA_ENABLE_CUDASIM") not in (None, "", "0") or numba.config.ENABLE_CUDASIM:
        raise SystemExit("Native GPU required; simulator timing is not hardware timing.")
    if not cuda.is_available():
        raise SystemExit("CUDA unavailable: record this limitation rather than report timings.")
    # Small exact integer-valued float32 terms; independent host oracle sums int64.
    n = 16384
    terms = (np.arange(n * 4, dtype=np.int64) % 17 - 8).reshape(n, 4)
    reference = terms.sum(axis=1).astype(np.float32)
    host = np.ascontiguousarray(terms.astype(np.float32).ravel())
    device = cuda.to_device(host)
    outputs = [cuda.device_array(n, dtype=np.float32) for _ in range(2)]
    kernels = [chain, independent]
    block = 128
    grid = (n + block - 1) // block
    # Same geometry and work; warm both before sampling.
    for k, out in zip(kernels, outputs):
        for _ in range(3):
            k[grid, block](device, out)
        cuda.synchronize()
        np.testing.assert_array_equal(out.copy_to_host(), reference)
    samples = {k.__name__: {"event": [], "wall": []} for k in kernels}
    start, end = cuda.event(timing=True), cuda.event(timing=True)
    # Fixed workload, alternate order, serialized samples, no overlap claim.
    for rep in range(9):
        for index in ([0, 1] if rep % 2 == 0 else [1, 0]):
            k, out = kernels[index], outputs[index]
            start.record()
            k[grid, block](device, out)
            end.record()
            end.synchronize()
            samples[k.__name__]["event"].append(float(cuda.event_elapsed_time(start, end)))
            # Host interval includes allocations, H2D, kernel and D2H;
            # excludes correctness comparison and deallocation below.
            begin = time.perf_counter()
            d = cuda.to_device(host)
            o = cuda.device_array(n, dtype=np.float32)
            k[grid, block](d, o)
            result = o.copy_to_host()
            cuda.synchronize()
            elapsed = (time.perf_counter() - begin) * 1000
            np.testing.assert_array_equal(result, reference)
            samples[k.__name__]["wall"].append(elapsed)
            del d, o
    for out in outputs:
        np.testing.assert_array_equal(out.copy_to_host(), reference)
    device_info = cuda.get_current_device()
    print(json.dumps({"kind": "native measurement", "platform": platform.platform(),
          "environment": environment(), "device": str(device_info.name),
          "compute_capability": list(device_info.compute_capability),
          "n": n, "grid": grid, "block": block, "repetitions": 9,
          "warmup_per_kernel": 3, "correctness": "full independent CPU array comparison",
          "boundaries": {"event": "device kernel interval, preallocated buffers",
                         "wall": "allocation, H2D, kernel, D2H, synchronization; excludes deallocation and correctness comparison"},
          "samples": {k: {b: summary(v) for b, v in item.items()} for k, item in samples.items()}}, indent=2))


def stream_demo():
    """Native correctness only: distinct pinned buffers, stream completion before reuse."""
    if numba.config.ENABLE_CUDASIM or not cuda.is_available():
        raise SystemExit("Native GPU required.")
    streams = [cuda.stream(), cuda.stream()]
    hosts = [cuda.pinned_array(128, dtype=np.int32) for _ in streams]
    results = [cuda.pinned_array(128, dtype=np.int32) for _ in streams]
    devices, outputs, events = [], [], []
    for i, s in enumerate(streams):
        hosts[i][:] = np.arange(128, dtype=np.int32) + i
        d = cuda.to_device(hosts[i], stream=s)
        o = cuda.device_array(128, dtype=np.int32, stream=s)
        devices.append(d)
        outputs.append(o)
        transform[1, 128, s](d, o)
        o.copy_to_host(results[i], stream=s)
        done = cuda.event(timing=False)
        done.record(s)
        events.append(done)
    for i, event in enumerate(events):
        event.synchronize()
        np.testing.assert_array_equal(results[i], 2 * hosts[i] + 1)
    print("Native stream correctness verified; no overlap measured.")


if __name__ == "__main__":
    import sys
    if sys.argv[1:] == ["--streams"]:
        stream_demo()
    elif not sys.argv[1:]:
        main()
    else:
        raise SystemExit("usage: python native-measure.py [--streams]")
