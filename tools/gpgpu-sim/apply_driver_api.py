"""Replace GPGPU-Sim driver-API stubs with working bodies and add a
thread-free simulation mode (GPGPUSIM_NO_THREADS) for WebAssembly."""
import re, sys, pathlib
root = pathlib.Path(sys.argv[1])
rt = root / 'libcuda/cuda_runtime_api.cc'
s = rt.read_text()

PRIMARY = '  *pctx = (CUcontext)GPGPUSim_Context(GPGPU_Context());\n  return CUDA_SUCCESS;\n'
SYNC = '  GPGPU_Context()->synchronize();\n  return CUDA_SUCCESS;\n'
bodies = {
 'cuInit': '  GPGPUSim_Context(GPGPU_Context());\n  return CUDA_SUCCESS;\n',
 'cuDevicePrimaryCtxRetain': PRIMARY,
 'cuDevicePrimaryCtxRelease': '  return CUDA_SUCCESS;\n',
 'cuCtxCreate': PRIMARY,
 'cuCtxGetCurrent': PRIMARY,
 'cuCtxSetCurrent': '  return CUDA_SUCCESS;\n',
 'cuCtxPushCurrent': '  return CUDA_SUCCESS;\n',
 'cuCtxPopCurrent': '  if (pctx) *pctx = (CUcontext)GPGPUSim_Context(GPGPU_Context());\n  return CUDA_SUCCESS;\n',
 'cuCtxSynchronize': SYNC,
 'cuStreamSynchronize': SYNC,
 'cuMemGetInfo': '  if (free) *free = (size_t)1 << 30;\n  if (total) *total = (size_t)1 << 30;\n  return CUDA_SUCCESS;\n',
 'cuMemAlloc': ('  void *p = NULL;\n'
                '  if (cudaMallocInternal(&p, bytesize) != cudaSuccess) return CUDA_ERROR_OUT_OF_MEMORY;\n'
                '  *dptr = (CUdeviceptr)(size_t)p;\n  return CUDA_SUCCESS;\n'),
 'cuMemFree': '  return CUDA_SUCCESS;  // GPGPU-Sim never reuses device memory\n',
 'cuMemcpyHtoD': ('  cudaMemcpyInternal((void *)(size_t)dstDevice, srcHost, ByteCount,\n'
                  '                     cudaMemcpyHostToDevice);\n' + SYNC),
 'cuMemcpyDtoH': ('  cudaMemcpyInternal(dstHost, (const void *)(size_t)srcDevice, ByteCount,\n'
                  '                     cudaMemcpyDeviceToHost);\n' + SYNC),
 'cuModuleLoadData': (
   '  static unsigned next_handle = 0x10000;\n'
   '  unsigned handle = next_handle++;\n'
   '  gpgpu_context *ctx = GPGPU_Context();\n'
   '  CUctx_st *context = GPGPUSim_Context(ctx);\n'
   '  symbol_table *symtab =\n'
   '      ctx->gpgpu_ptx_sim_load_ptx_from_string((const char *)image, handle);\n'
   '  if (!symtab) return CUDA_ERROR_INVALID_PTX;\n'
   '  context->add_binary(symtab, handle);\n'
   '  ctx->api->load_static_globals(symtab, STATIC_ALLOC_LIMIT, 0xFFFFFFFF,\n'
   '                                context->get_device()->get_gpgpu());\n'
   '  ctx->api->load_constants(symtab, STATIC_ALLOC_LIMIT,\n'
   '                           context->get_device()->get_gpgpu());\n'
   '  *module = (CUmodule)(size_t)handle;\n'
   '  return CUDA_SUCCESS;\n'),
 'cuModuleUnload': '  return CUDA_SUCCESS;\n',
 'cuModuleGetFunction': (
   '  // The function handle doubles as the "hostFun" key GPGPU-Sim uses.\n'
   '  CUctx_st *context = GPGPUSim_Context(GPGPU_Context());\n'
   '  char *key = strdup(name);\n'
   '  context->register_function((unsigned)(size_t)hmod, key, name);\n'
   '  function_info *entry = context->get_kernel(key);\n'
   '  if (!entry) return CUDA_ERROR_NOT_FOUND;\n'
   '  // ptxas normally supplies registers and memory use; functional\n'
   '  // simulation needs only a consistent record.\n'
   '  gpgpu_ptx_sim_info info = {};\n'
   '  entry->set_kernel_info(info);\n'
   '  *hfunc = (CUfunction)key;\n'
   '  return CUDA_SUCCESS;\n'),
}
for name, body in bodies.items():
    pat = re.compile(r'(\nCUresult CUDAAPI ' + name + r'\([^)]*\)\s*\{\n)(.*?)(\n\}\n)', re.S)
    matches = [m for m in pat.finditer(s) if 'has not been implemented yet' in m.group(2)]
    if not matches:
        sys.exit(f'no stub found for {name}')
    m = matches[0]   # first stub: the CUDART_VERSION >= 3020 definition
    s = s[:m.start(2)] + body.rstrip('\n') + s[m.end(2):]
    print('implemented', name, f'({len(matches)} stub definitions, replaced first)')
rt.write_text(s)

ep = root / 'src/gpgpusim_entrypoint.cc'
e = ep.read_text()
pump = '''
#ifdef GPGPUSIM_NO_THREADS
// Run queued stream operations on the calling thread (no simulation thread).
static void run_pending_inline(gpgpu_context *ctx) {
  GPGPUsim_ctx *g = ctx->the_gpgpusim;
  while (!g->g_stream_manager->empty_protected() && !g->g_sim_done) {
    g->g_sim_active = true;
    bool sim_cycles = false;
    g->g_the_gpu->init();
    bool active;
    do {
      if (g->g_stream_manager->operation(&sim_cycles) &&
          !g->g_the_gpu->active())
        break;
      if (g->g_the_gpu->is_functional_sim()) {
        kernel_info_t *kernel = g->g_the_gpu->get_functional_kernel();
        assert(kernel);
        ctx->func_sim->gpgpu_cuda_ptx_sim_main_func(*kernel);
        g->g_the_gpu->finish_functional_sim(kernel);
      }
      if (g->g_the_gpu->active()) {
        g->g_the_gpu->cycle();
        sim_cycles = true;
        g->g_the_gpu->deadlock_check();
      }
      active = g->g_the_gpu->active() ||
               !g->g_stream_manager->empty_protected();
    } while (active && !g->g_sim_done);
    if (sim_cycles) {
      g->g_the_gpu->print_stats(g->g_the_gpu->last_streamID);
      g->g_the_gpu->update_stats();
    }
    g->g_sim_active = false;
  }
}
#endif

void gpgpu_context::synchronize() {'''
e = e.replace('\nvoid gpgpu_context::synchronize() {', pump, 1)
e = e.replace('  printf("GPGPU-Sim: synchronize waiting for inactive GPU simulation\\n");',
              '#ifdef GPGPUSIM_NO_THREADS\n  run_pending_inline(this);\n  return;\n#endif\n'
              '  printf("GPGPU-Sim: synchronize waiting for inactive GPU simulation\\n");', 1)
e = e.replace('void gpgpu_context::start_sim_thread(int api) {',
              'void gpgpu_context::start_sim_thread(int api) {\n#ifdef GPGPUSIM_NO_THREADS\n'
              '  the_gpgpusim->g_sim_done = false;\n  return;\n#endif', 1)
assert e.count('GPGPUSIM_NO_THREADS') == 3, 'entrypoint patch did not apply'
ep.write_text(e)
print('entrypoint patched')

# Upstream bug: load_ptx_from_string calls init_parser(), which fopen()s the
# file name and parses it, so with no file it reads stdin. Write the PTX to
# that file (MEMFS under wasm) and parse it once.
pl = root / 'src/cuda-sim/ptx_loader.cc'
t = pl.read_text()
start = t.index('  if (g_save_embedded_ptx) {\n    FILE *fp = fopen(buf, "w");')
end = t.index('  ptx_lex_destroy(ptx_parser->scanner);\n', start) + len('  ptx_lex_destroy(ptx_parser->scanner);\n')
t = t[:start] + ('  {\n    FILE *fp = fopen(buf, "w");\n    fprintf(fp, "%s", p);\n    fclose(fp);\n  }\n'
                 '  symbol_table *symtab = init_parser(buf);\n'
                 '  if (!g_save_embedded_ptx) remove(buf);\n') + t[end:]
pl.write_text(t)
print('ptx_loader patched')

# Stream-0 operations spin until the simulation thread drains them; with no
# thread, drain them here instead.
sm = root / 'src/stream_manager.cc'
u = sm.read_text()
old = '  if (!m_gpu->is_SST_mode() && (m_cuda_launch_blocking || stream == NULL)) {\n'
assert old in u
u = u.replace(old, '#ifdef GPGPUSIM_NO_THREADS\n'
              '  if (m_cuda_launch_blocking || stream == NULL) m_gpu->gpgpu_ctx->synchronize();\n'
              '  return;\n#endif\n' + old, 1)
old2 = '  bool block = !stream || m_cuda_launch_blocking;\n'
u = u.replace(old2, '#ifdef GPGPUSIM_NO_THREADS\n  bool block = false;\n#else\n' + old2 + '#endif\n', 1)
sm.write_text(u)
print('stream_manager patched')

# The AccelWattch power model forces SSE flags, which wasm rejects.
aw = root / 'src/accelwattch/CMakeLists.txt'
w = aw.read_text()
old = '    target_compile_options(accelwattch PRIVATE "-msse2;-mfpmath=sse")'
if old in w:
    w = w.replace(old, '    if(NOT EMSCRIPTEN)\n    ' + old.strip() + '\n    endif()', 1)
    aw.write_text(w)
    print('accelwattch flags patched')

# --- WebAssembly portability (wasm32 + musl) --------------------------------
def patch(rel, old, new):
    p = root / rel
    t = p.read_text()
    assert old in t, f'{rel}: anchor not found'
    p.write_text(t.replace(old, new, 1))
    print('patched', rel)

# uint64_t is unsigned long long on wasm32, so this overload duplicates the
# new_addr_type one.
patch('src/abstract_hardware_model.h',
      '  void set_tma_access_addrs(const std::vector<uint64_t> &addrs) {',
      '#ifndef __EMSCRIPTEN__\n  void set_tma_access_addrs(const std::vector<uint64_t> &addrs) {')
patch('src/abstract_hardware_model.h',
      '      m_tma_access_addrs.push_back(addr);\n    }\n  }\n',
      '      m_tma_access_addrs.push_back(addr);\n    }\n  }\n#endif\n')
# __GNUC_PREREQ is a glibc macro.
patch('libcuda/cuda_runtime_api.cc', '#if defined __APPLE__\n#define __my_func__',
      '#if defined __APPLE__ || defined __EMSCRIPTEN__\n#define __my_func__')
# CUDA's math_functions.hpp calls glibc's __isnan/__isinf/__finite.
patch('src/cuda-sim/cuda-math.h', '#undef __CUDACC__\n#define __CUDA_INTERNAL_COMPILATION__',
      '#ifdef __EMSCRIPTEN__\n'
      'static inline int __isnan(double x) { return std::isnan(x); }\n'
      'static inline int __isinf(double x) { return std::isinf(x); }\n'
      'static inline int __finite(double x) { return std::isfinite(x); }\n'
      'static inline int __isnanf(float x) { return std::isnan(x); }\n'
      'static inline int __isinff(float x) { return std::isinf(x); }\n'
      'static inline int __finitef(float x) { return std::isfinite(x); }\n'
      'static inline int __signbit(double x) { return std::signbit(x); }\n'
      'static inline int __signbitf(float x) { return std::signbit(x); }\n'
      '#endif\n'
      '#undef __CUDACC__\n#define __CUDA_INTERNAL_COMPILATION__')
# execinfo.h (backtrace) is glibc-only; skip the crash handler under wasm.
patch('src/gpgpu-sim/gpu-sim.cc', '#include <execinfo.h>',
      '#ifndef __EMSCRIPTEN__\n#include <execinfo.h>\n#endif')
patch('src/gpgpu-sim/gpu-sim.cc', 'static void crash_handler(int sig) {',
      '#ifdef __EMSCRIPTEN__\nstatic void install_crash_handlers() {}\n#else\nstatic void crash_handler(int sig) {')
patch('src/gpgpu-sim/gpu-sim.cc',
      '    signal(SIGABRT, crash_handler);\n    installed = true;\n  }\n}\n',
      '    signal(SIGABRT, crash_handler);\n    installed = true;\n  }\n}\n#endif\n')
# x86 breakpoint used by the interactive debugger.
patch('src/gpgpu-sim/gpu-sim.cc', '    asm("int $03");',
      '#ifdef __EMSCRIPTEN__\n    abort();\n#else\n    asm("int $03");\n#endif')

# --- Driver API, part 2: what numba.cuda's ctypes driver uses ----------------
rt = root / 'libcuda/cuda_runtime_api.cc'
s = rt.read_text()
OK = '  return CUDA_SUCCESS;\n'
NS = '  return CUDA_ERROR_NOT_SUPPORTED;\n'
COPY = lambda dst, src, kind: (f'  cudaMemcpyInternal({dst}, {src}, ByteCount, {kind});\n'
                               '  GPGPU_Context()->synchronize();\n' + OK)
bodies2 = {
 'cuDeviceComputeCapability': '  *major = 8;\n  *minor = 0;\n' + OK,
 'cuDevicePrimaryCtxGetState': '  if (flags) *flags = 0;\n  if (active) *active = 1;\n' + OK,
 'cuDevicePrimaryCtxReset': OK,
 'cuDevicePrimaryCtxSetFlags': OK,
 'cuCtxGetDevice': '  *device = 0;\n' + OK,
 'cuCtxDestroy': OK,
 'cuModuleLoadDataEx': '  return cuModuleLoadData(module, image);\n',
 'cuModuleGetGlobal': NS,
 'cuFuncSetCacheConfig': OK,
 'cuMemsetD8': ('  cudaMemsetInternal((void *)(size_t)dstDevice, uc, N);\n' + OK),
 'cuMemsetD8Async': ('  GPGPU_Context()->synchronize();\n'
                     '  cudaMemsetInternal((void *)(size_t)dstDevice, uc, N);\n' + OK),
 'cuMemcpyHtoDAsync': COPY('(void *)(size_t)dstDevice', 'srcHost', 'cudaMemcpyHostToDevice'),
 'cuMemcpyDtoHAsync': COPY('dstHost', '(const void *)(size_t)srcDevice', 'cudaMemcpyDeviceToHost'),
 'cuMemcpyDtoD': COPY('(void *)(size_t)dstDevice', '(const void *)(size_t)srcDevice', 'cudaMemcpyDeviceToDevice'),
 'cuMemcpyDtoDAsync': COPY('(void *)(size_t)dstDevice', '(const void *)(size_t)srcDevice', 'cudaMemcpyDeviceToDevice'),
 # One in-order queue: every operation completes before the call returns.
 'cuStreamCreate': '  *phStream = (CUstream)(size_t)0x5000;\n' + OK,
 'cuStreamDestroy': OK,
 'cuStreamAddCallback': '  callback(hStream, CUDA_SUCCESS, userData);\n' + OK,
 'cuStreamWaitEvent': OK,
 'cuMemHostAlloc': '  *pp = malloc(bytesize);\n  return *pp ? CUDA_SUCCESS : CUDA_ERROR_OUT_OF_MEMORY;\n',
 'cuMemFreeHost': '  free(p);\n' + OK,
 'cuMemHostRegister': OK,
 'cuMemHostUnregister': OK,
 'cuMemHostGetDevicePointer': NS,
 'cuEventCreate': '  *phEvent = (CUevent)calloc(1, 16);\n' + OK,
 'cuEventDestroy': '  free(hEvent);\n' + OK,
 'cuEventRecord': OK,
 'cuEventQuery': OK,
 'cuEventSynchronize': OK,
 'cuEventElapsedTime': '  *pMilliseconds = 0.0f;\n' + OK,
 'cuPointerGetAttribute': NS,
 'cuMemGetAddressRange': NS,
 'cuFuncGetAttribute': ('  switch (attrib) {\n'
                        '    case CU_FUNC_ATTRIBUTE_MAX_THREADS_PER_BLOCK: *pi = 1024; break;\n'
                        '    case CU_FUNC_ATTRIBUTE_PTX_VERSION:\n'
                        '    case CU_FUNC_ATTRIBUTE_BINARY_VERSION: *pi = 80; break;\n'
                        '    default: *pi = 0;\n  }\n' + OK),
}
for name, body in bodies2.items():
    pat = re.compile(r'(\nCUresult CUDAAPI ' + name + r'\([^)]*\)\s*\{\n)(.*?)(\n\}\n)', re.S)
    matches = [m for m in pat.finditer(s) if 'has not been implemented yet' in m.group(2)]
    if not matches:
        sys.exit(f'no stub found for {name}')
    m = matches[0]
    s = s[:m.start(2)] + body.rstrip('\n') + s[m.end(2):]
print(f'implemented {len(bodies2)} more driver functions')

# Unknown device attributes: report an error instead of abort().
old = '        printf("ERROR: Attribute number %d unimplemented \\n", attr);\n        abort();'
assert old in s
s = s.replace(old, '        return g_last_cudaError = cudaErrorInvalidValue;', 1)
old = '  cudaError_t e = cudaDeviceGetAttribute(pi, (cudaDeviceAttr)attrib, dev);\n  assert(e == cudaSuccess);\n'
assert old in s
s = s.replace(old, '  cudaError_t e = cudaDeviceGetAttribute(pi, (cudaDeviceAttr)attrib, dev);\n'
              '  if (e != cudaSuccess) return CUDA_ERROR_INVALID_VALUE;\n', 1)

# Functions GPGPU-Sim does not define at all.
s += '''
extern "C" CUresult CUDAAPI cuDeviceGetUuid(CUuuid *uuid, CUdevice dev) {
  memset(uuid, 0, sizeof(*uuid));
  memcpy(uuid->bytes, "GPGPU-Sim", 9);
  return CUDA_SUCCESS;
}
extern "C" CUresult CUDAAPI cuDeviceGetUuid_v2(CUuuid *uuid, CUdevice dev) {
  return cuDeviceGetUuid(uuid, dev);
}
'''
rt.write_text(s)

# LLVM's NVPTX backend (Numba) declares module globals with `.common`
# linkage; the parser has no rule for it. Storage is the same as .global, so
# the lexer drops the keyword.
patch('src/cuda-sim/ptx.l', '\\.weak TC; return WEAK_DIRECTIVE;\n',
      '\\.weak TC; return WEAK_DIRECTIVE;\n\\.common TC; /* linkage only */\n')

# Double literals are scanned with %Lx, which glibc reads as %llx but musl
# (Emscripten) treats as long double and stores nothing: every 0d... constant
# became 0.0.
patch('src/cuda-sim/ptx.l', 'sscanf(yytext+2,"%Lx", (unsigned long long*)',
      'sscanf(yytext+2,"%llx", (unsigned long long*)')

# LLVM lowers llvm.copysign to the PTX copysign instruction, which the
# simulator did not know. copysign.type d, a, b gives b with the sign of a.
patch('src/cuda-sim/opcodes.def', 'OP_DEF(MIN_OP,min_impl,"min",1,1)\n',
      'OP_DEF(MIN_OP,min_impl,"min",1,1)\nOP_DEF(COPYSIGN_OP,copysign_impl,"copysign",1,1)\n')
patch('src/cuda-sim/ptx.l', 'cos\tTC; yylval->int_value = COS_OP; return OPCODE;\n',
      'cos\tTC; yylval->int_value = COS_OP; return OPCODE;\n'
      'copysign\tTC; yylval->int_value = COPYSIGN_OP; return OPCODE;\n')
patch('src/cuda-sim/cuda-sim.cc', '    case MAX_OP:\n', '    case COPYSIGN_OP:\n    case MAX_OP:\n')
patch('src/cuda-sim/instructions.cc', 'void cos_impl(const ptx_instruction *pI, ptx_thread_info *thread) {',
      'void copysign_impl(const ptx_instruction *pI, ptx_thread_info *thread) {\n'
      '  const operand_info &dst = pI->dst();\n'
      '  unsigned type = pI->get_type();\n'
      '  ptx_reg_t a = thread->get_operand_value(pI->src1(), dst, type, thread, 1);\n'
      '  ptx_reg_t b = thread->get_operand_value(pI->src2(), dst, type, thread, 1);\n'
      '  ptx_reg_t d;\n'
      '  if (type == F32_TYPE)\n'
      '    d.f32 = copysignf(b.f32, a.f32);\n'
      '  else if (type == F64_TYPE)\n'
      '    d.f64 = copysign(b.f64, a.f64);\n'
      '  else\n'
      '    assert(0);\n'
      '  thread->set_operand_value(dst, d, type, thread, pI);\n'
      '}\n\n'
      'void cos_impl(const ptx_instruction *pI, ptx_thread_info *thread) {')

# neg.f32/f64 computed 0 - x, which gives +0 for neg(+0); LLVM's fneg
# lowers to neg and relies on the sign flip.
patch('src/cuda-sim/instructions.cc', '      data.f32 = 0.0f - src1_data.f32;\n',
      '      data.f32 = -src1_data.f32;\n')
patch('src/cuda-sim/instructions.cc', '      data.f64 = 0.0f - src1_data.f64;\n',
      '      data.f64 = -src1_data.f64;\n')

# CmpOp's .b16 and .b32 cases fall through to the .b64 case, so
# setp.eq.b32/setp.ne.b32 compared all 64 bits of the registers, including
# stale upper bits. LLVM emits setp.eq.b32 for every 32-bit equality test.
patch('src/cuda-sim/instructions.cc',
      '          t = (a.u16 != b.u16);\n          break;\n        default:\n          assert(0);\n      }\n\n    case B32_TYPE:',
      '          t = (a.u16 != b.u16);\n          break;\n        default:\n          assert(0);\n      }\n      break;\n\n    case B32_TYPE:')
patch('src/cuda-sim/instructions.cc',
      '          t = (a.u32 != b.u32);\n          break;\n        default:\n          assert(0);\n      }\n    case B64_TYPE:',
      '          t = (a.u32 != b.u32);\n          break;\n        default:\n          assert(0);\n      }\n      break;\n    case B64_TYPE:')

# arg_buffer_t owns a malloc'd parameter value but has no real copy
# constructor (the "copy" constructor takes an extra argument), so container
# copies are shallow and free the buffer twice. Calls with many parameters
# crash or corrupt memory.
patch('src/cuda-sim/ptx_ir.h',
      '  void operator=(const arg_buffer_t &another) { make_copy(another); }\n',
      '  arg_buffer_t(const arg_buffer_t &another) : m_src_op(another.m_src_op) {\n'
      '    make_copy(another);\n  }\n'
      '  arg_buffer_t &operator=(const arg_buffer_t &another) {\n'
      '    if (this != &another) {\n'
      '      if (m_is_param) free(m_param_value);\n'
      '      make_copy(another);\n    }\n    return *this;\n  }\n')

# Occupancy queries (used by kernel.forall and launch-size helpers), from the
# A100 limits: 2,048 resident threads per SM, 1,024 per block, 108 SMs.
def implement(functions):
    t = rt.read_text()
    for name, body in functions.items():
        pat = re.compile(r'(\nCUresult CUDAAPI ' + name + r'\([^)]*\)\s*\{\n)(.*?)(\n\}\n)', re.S)
        found = [m for m in pat.finditer(t) if 'has not been implemented yet' in m.group(2)]
        if not found:
            sys.exit(f'no stub found for {name}')
        m = found[0]
        t = t[:m.start(2)] + body.rstrip('\n') + t[m.end(2):]
    rt.write_text(t)
    print(f'implemented {len(functions)} more driver functions')

ACTIVE = ('  if (blockSize <= 0) return CUDA_ERROR_INVALID_VALUE;\n'
          '  *numBlocks = 2048 / blockSize;\n  if (*numBlocks > 32) *numBlocks = 32;\n' + OK)
POTENTIAL = ('  int limit = blockSizeLimit > 0 && blockSizeLimit < 1024 ? blockSizeLimit : 1024;\n'
             '  *blockSize = limit;\n  *minGridSize = 108 * (2048 / limit);\n' + OK)
implement({
    'cuOccupancyMaxActiveBlocksPerMultiprocessor': ACTIVE,
    'cuOccupancyMaxActiveBlocksPerMultiprocessorWithFlags': ACTIVE,
    'cuOccupancyMaxPotentialBlockSize': POTENTIAL,
    'cuOccupancyMaxPotentialBlockSizeWithFlags': POTENTIAL,
})
