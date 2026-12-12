// Browser entry points for the GPGPU-Sim WebAssembly build.
//
// Everything here goes through the CUDA driver API that the patch in
// apply_driver_api.py completes (cuModuleLoadData, cuMemAlloc, cuMemcpy*,
// cuLaunchKernel, ...). The five lab_* style exports keep the interface that
// cuda-python-lab's src/gpgpu-device.mjs already calls.
#include <cuda.h>
#include <emscripten/emscripten.h>
#include <stdint.h>
#include <stdlib.h>
#include <unistd.h>

static CUmodule g_module = nullptr;

static int ensure_init() {
  static int done = 0;
  if (done) return 0;
  // Functional simulation: correct results without cycle-level timing.
  setenv("PTX_SIM_MODE_FUNC", "1", 1);
  if (chdir("/sim") != 0) return 1;  // gpgpusim.config is embedded there
  CUdevice dev;
  CUcontext ctx;
  if (cuInit(0) || cuDeviceGet(&dev, 0) || cuDevicePrimaryCtxRetain(&ctx, dev))
    return 1;
  done = 1;
  return 0;
}

extern "C" {

EMSCRIPTEN_KEEPALIVE uint32_t allocate_buffer(uint32_t bytes) {
  CUdeviceptr p = 0;
  if (ensure_init() || cuMemAlloc(&p, bytes)) return 0;
  return (uint32_t)p;
}

EMSCRIPTEN_KEEPALIVE int upload_buffer(uint32_t device, const void *host,
                                       uint32_t bytes) {
  return ensure_init() || cuMemcpyHtoD((CUdeviceptr)device, host, bytes);
}

EMSCRIPTEN_KEEPALIVE int download_buffer(void *host, uint32_t device,
                                         uint32_t bytes) {
  return ensure_init() || cuMemcpyDtoH(host, (CUdeviceptr)device, bytes);
}

EMSCRIPTEN_KEEPALIVE int load_module(const char *ptx) {
  if (ensure_init()) return 1;
  return cuModuleLoadData(&g_module, ptx) != CUDA_SUCCESS;
}

// values: one little-endian u64 per parameter. GPGPU-Sim reads each
// parameter's size and offset from the PTX signature, so sizes/offsets are
// only checked for count.
EMSCRIPTEN_KEEPALIVE int launch_kernel(const char *entry, uint64_t *values,
                                       uint32_t *sizes, uint32_t *offsets,
                                       uint32_t count, uint32_t gx, uint32_t gy,
                                       uint32_t gz, uint32_t bx, uint32_t by,
                                       uint32_t bz) {
  (void)sizes;
  (void)offsets;
  if (ensure_init() || !g_module) return 1;
  CUfunction fn;
  if (cuModuleGetFunction(&fn, g_module, entry)) return 2;
  void **params = (void **)malloc(sizeof(void *) * (count ? count : 1));
  for (uint32_t i = 0; i < count; i++) params[i] = &values[i];
  CUresult r = cuLaunchKernel(fn, gx, gy, gz, bx, by, bz, 0, nullptr, params,
                              nullptr);
  free(params);
  if (r) return 3;
  return cuCtxSynchronize() != CUDA_SUCCESS;
}

}  // extern "C"
