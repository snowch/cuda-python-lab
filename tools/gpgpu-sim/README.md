# GPGPU-Sim WebAssembly build

`build.sh` rebuilds `vendor/gpgpu-sim.js.gz` and `vendor/gpgpu-sim.wasm.gz`
from pinned sources. Before this recipe the vendored binary was copied from
cuda-cpp-lab without its build source (issue #226).

```sh
tools/gpgpu-sim/build.sh /tmp/gpgpu-sim-build           # browser simulator
tools/gpgpu-sim/build.sh /tmp/gpgpu-sim-build pyodide   # also libcuda.so for Pyodide
gzip -9n -c /tmp/gpgpu-sim-build/out/gpgpu-sim.js   > vendor/gpgpu-sim.js.gz
gzip -9n -c /tmp/gpgpu-sim-build/out/gpgpu-sim.wasm > vendor/gpgpu-sim.wasm.gz
# then update the two sha256 values in scripts/build.mjs (printed by build.sh)
```

It needs git, python3, cmake, make, flex and bison, and network access to
GitHub (sources, emsdk), the Emscripten release mirror and PyPI. A clean
build takes about five minutes on four cores.

## Inputs

| Input | Pin | Why |
| --- | --- | --- |
| GPGPU-Sim | `gpgpu-sim/gpgpu-sim_distribution` @ `c3eeb6d` | simulator |
| GPU config | `configs/tested-cfgs/SM80_A100` | A100, compute capability 8.0 |
| zlib | 1.3.1 | GPGPU-Sim dependency |
| Emscripten | 4.0.20 (browser), 3.1.58 (Pyodide) | 3.1.58 matches Pyodide 0.27.7 |
| CUDA headers | `nvidia-cuda-{runtime,nvcc,profiler-api}-cu12` 12.8 from PyPI | `cuda.h` and friends |

No NVIDIA binary is compiled in or executed: `nvcc` is a script that prints
the version GPGPU-Sim's CMake asks for, and `libcudart.so` is an empty file
that CMake only checks exists. Kernels run in functional mode
(`PTX_SIM_MODE_FUNC=1`): results are exact, cycle counts are not modelled.

## What `apply_driver_api.py` changes

GPGPU-Sim implements the CUDA runtime API for programs built with nvcc. Most
of its driver API (`cu*`) is stubs that print a warning and return success.
The patch:

1. **Completes the driver API that Numba uses**: `cuInit`, primary
   contexts, `cuModuleLoadData(Ex)` from PTX text, `cuModuleGetFunction`,
   `cuMemAlloc`, `cuMemcpy{HtoD,DtoH,DtoD}` (and async forms), `cuMemsetD8`,
   `cuCtxSynchronize`, streams, events, host allocation and function
   attributes. Unsupported calls return an error instead of success. Streams
   and events are one in-order queue: each call completes before it returns.
2. **Runs without threads** (`GPGPUSIM_NO_THREADS`). GPGPU-Sim normally
   simulates on a pthread. Browsers only allow threads with cross-origin
   isolation headers, so kernels run on the calling thread when the program
   synchronizes.
3. **Fixes loading PTX from a string.** Upstream parses a file named after
   the module and reads stdin when it does not exist.
4. **Ports to wasm32/musl**: glibc-only calls (`__isnan`, `backtrace`,
   `__GNUC_PREREQ`), an x86 `int 3`, SSE flags in AccelWattch, and a
   `uint64_t` overload that duplicates `unsigned long long` on wasm32.

`sim_api.cc` keeps the five exports `src/gpgpu-device.mjs` calls
(`allocate_buffer`, `upload_buffer`, `download_buffer`, `load_module`,
`launch_kernel`) and implements them with the driver API above.

## Pyodide side module (spike)

`out/libcuda.so` is the same simulator built as an Emscripten side module for
Pyodide. Python can load it with `ctypes`, and Numba's own CUDA driver can
use it in place of NVIDIA's driver:

```python
os.environ.update(NUMBA_DISABLE_CUDA="0",          # Numba disables CUDA on 32-bit by default
                  NUMBA_CUDA_USE_NVIDIA_BINDING="0",
                  NUMBA_CUDA_DRIVER="/usr/lib/libcuda.so",
                  PTX_SIM_MODE_FUNC="1")
os.chdir("/sim")                                   # holds gpgpusim.config
from numba import cuda
d_a = cuda.to_device(a)                            # cuMemAlloc_v2 + cuMemcpyHtoD_v2
```

See issue #226 for what this would replace and what is left.

## Licences

GPGPU-Sim is BSD-licensed (UBC), with AccelWattch under BSD-2-Clause. Its
`libcuda/cuda_runtime_api.cc` and `cuda-math.h` derive from NVIDIA's CUDA
toolkit, as its COPYRIGHT file notes. zlib is under the zlib licence. All of
these are in `vendor/gpgpu-sim-LICENSE.txt`.
