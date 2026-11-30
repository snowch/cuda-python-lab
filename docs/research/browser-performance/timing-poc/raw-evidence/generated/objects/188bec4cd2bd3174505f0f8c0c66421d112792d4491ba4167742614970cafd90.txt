// Gate 4 browser-only bounded extension of the accepted Gate 3 probe. Fresh Worker/module per launch.
// Generated header contains the exact two archived PTX sources; no runtime CUDA API.
#include <array>
#include <vector>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <limits>
#include <memory>
#include "abstract_hardware_model.h"
#include "cuda-sim/cuda-sim.h"
#include "cuda-sim/ptx_ir.h"
#include "gpgpu-sim/gpu-sim.h"
#include "gpgpu-sim/shader.h"
#include "gpgpu_context.h"
#include <cstring>
#include "gate3-variants.h"
static int fail(const char *stage) {
  std::fprintf(stderr,"GATE3_FAIL %s\n",stage); std::fflush(stderr); return 1;
}
// Bounded liveness diagnostics; these snapshots are not completed-kernel metrics.
static int progress(gpgpu_sim *gpu, kernel_info_t *grid, unsigned ticks) {
  unsigned threads=0, ctas=0;
  int first_core=-1;
  auto clusters=gpu->get_simt_core_clusters();
  for (unsigned i=0;i<gpu->get_n_simt_core_clusters();++i) {
    threads+=clusters[i]->get_not_completed();
    ctas+=clusters[i]->get_n_active_cta();
    if (first_core<0 && clusters[i]->get_not_completed()) {
      auto cores=clusters[i]->get_shader_cores();
      const auto *cfg=gpu->getShaderCoreConfig();
      for (unsigned j=0;j<cfg->n_simt_cores_per_cluster;++j)
        if (cores[j]->get_not_completed()) {
          first_core=static_cast<int>(cfg->cid_to_sid(j,i)); break;
        }
    }
  }
  std::printf("GATE3_PROGRESS ticks=%u core_cycles=%llu committed_insns=%llu active_ctas=%u unfinished_threads=%u next_cta=%u grid_running=%d grid_done=%d tb_latency=%u first_core=%d\n",
      ticks,(unsigned long long)gpu->global_cycle(),
      (unsigned long long)gpu->gpu_sim_insn,ctas,threads,
      grid->get_next_cta_id_single(),(int)grid->running(),(int)grid->done(),
      (unsigned)grid->m_kernel_TB_latency,first_core);
  std::fflush(stdout);
  return first_core;
}
int main(int argc, char **argv) {
  if (argc != 4) return fail("resource-case-and-thread-arguments");
  const bool contiguous=std::strcmp(argv[2],"contiguous")==0;
  if (!contiguous && std::strcmp(argv[2],"strided")!=0) return fail("case");
  const unsigned threads=std::strcmp(argv[3],"32")==0 ? 32u : std::strcmp(argv[3],"128")==0 ? 128u : 0u;
  if (!threads || (threads==128 && !contiguous)) return fail("bounded-geometry");
  std::printf("GATE4_THREADS %u\n",threads);
  const char *ptx=contiguous ? contiguous_ptx : strided_ptx;
  const std::uint32_t expected_stride=contiguous ? 1u : 32u;
  std::printf("GATE3_CASE %s\n",argv[2]);
  char *end = nullptr;
  long regs = std::strtol(argv[1], &end, 10);
  if (!end || *end || regs <= 0 || regs > 255) return fail("resource-regs");
  setvbuf(stdout, nullptr, _IOLBF, 0);
  setenv("PTX_SIM_MODE_FUNC", "0", 1);
  auto *context = GPGPU_Context();
  auto *gpu = context->gpgpu_ptx_sim_init_perf();
  if (!gpu) return fail("init-device");
  auto *symbols = context->gpgpu_ptx_sim_load_ptx_from_string(ptx, 1);
  if (!symbols) return fail("load-ptx");
  auto *entry = symbols->lookup_function("probe");
  if (!entry || !entry->is_entry_point()) return fail("entry");
  // ptxas report for this exact PTX and SM80; zero stack/spills and no shared
  // memory must be verified by the runner. No occupancy or SASS claims.
  gpgpu_ptx_sim_info info{};
  info.regs = static_cast<int>(regs);
  entry->set_kernel_info(info);
  // The ordinary CUDA launch performs dynamic postdominator analysis and
  // predecode before enqueueing a grid (upstream cuda_runtime_api.cc:1020).
  // Assembly alone does not populate inst_t::isize/op/operand metadata.
  // This adapter bypasses that launch path, so restore its initialization.
  const auto start_pc=entry->get_start_PC();
  const auto *first=entry->get_instruction(start_pc);
  if (!first) return fail("first-instruction-missing");
  std::printf("GATE3_PREDECODE before pdom=%d valid=%d decoded_size=%u raw_size=%u\n",
      (int)entry->is_pdom_set(),(int)first->valid(),first->isize,first->inst_size());
  if (!entry->is_pdom_set()) {
    entry->do_pdom();
    entry->set_pdom();
  }
  // Validate bounded instruction metadata before entering the timing engine.
  // The first two known instructions are ld.param.u64; decode() uses
  // pc + isize for the second instruction, so check distinct PCs and sizes.
  if (!first->valid() || !first->isize || first->isize!=first->inst_size() ||
      first->pc!=start_pc) return fail("first-instruction-predecode");
  const auto *second=entry->get_instruction(start_pc+first->isize);
  if (!second || second==first || !second->valid() || !second->isize ||
      second->isize!=second->inst_size() ||
      second->pc!=start_pc+first->isize) return fail("second-instruction-predecode");
  std::printf("GATE3_PREDECODE after pdom=%d first_pc=%llu first_size=%u first_op=%d first_in=%u first_out=%u second_pc=%llu second_size=%u second_op=%d\n",
      (int)entry->is_pdom_set(),(unsigned long long)first->pc,first->isize,
      (int)first->op,(unsigned)first->incount,(unsigned)first->outcount,
      (unsigned long long)second->pc,second->isize,(int)second->op);
  std::fflush(stdout);
  std::array<std::uint32_t,3072> input;
  // Distinct values at every address expose incorrect source addressing.
  for (unsigned i=0;i<input.size();++i) input[i]=i+1;
  std::vector<std::uint32_t> output(threads,0xdeadbeefu);
  const auto output_bytes=output.size()*sizeof(std::uint32_t);
  auto a = reinterpret_cast<std::uintptr_t>(gpu->gpu_malloc(sizeof(input)));
  auto b = reinterpret_cast<std::uintptr_t>(gpu->gpu_malloc(output_bytes));
  // Same allocation order/size as #59; fail closed if address width or alignment
  // differs. No memory capacity API or >32-bit device address used in Gate 2.
  if (!a || !b || a%32 || b%32 ||
      std::uint64_t(a)+sizeof(input)>std::numeric_limits<std::uint32_t>::max() ||
      std::uint64_t(b)+output_bytes>std::numeric_limits<std::uint32_t>::max() ||
      std::uint64_t(a)+sizeof(input)>b) return fail("address-range");
  std::printf("GATE3_SETUP input=%llu output=%llu regs=%ld size_t=%zu\n",
      (unsigned long long)a,(unsigned long long)b,regs,sizeof(size_t));
  gpu->memcpy_to_gpu(a,input.data(),sizeof(input));
  gpu->memcpy_to_gpu(b,output.data(),output_bytes);
  const std::uint64_t input_ptr=a, output_ptr=b;
  // Source literal, not the runtime stride argument, controls addressing.
  const std::uint32_t stride=1,gap=2048;
  gpgpu_ptx_sim_arg_list_t args;
  args.emplace_back(&gap,4,20);
  args.emplace_back(&stride,4,16);
  args.emplace_back(&output_ptr,8,8);
  args.emplace_back(&input_ptr,8,0);
  // Process is disposable; on early failure do not delete an in-flight grid.
  // The upstream OpenCL helper selects a constructor that leaves m_streamID
  // uninitialized at this pinned revision. Timing launch uses it as a map key.
  // This probe has no texture bindings; use the explicit-stream constructor
  // and preserve the helper's reverse argument binding/finalization and count.
  auto *grid=new kernel_info_t(dim3(1,1,1),dim3(threads,1,1),entry,0ULL);
  unsigned argn=static_cast<unsigned>(args.size());
  for (auto &arg:args) entry->add_param_data(--argn,&arg);
  entry->finalize(grid->get_param_memory());
  ++context->func_sim->g_ptx_kernel_count;
  const auto uid=grid->get_uid();
  const auto stream=grid->get_streamID();
  if (!uid || gpu->finished_kernel()!=0) return fail("initial-uid");
  gpu->init();
  if (!gpu->can_start_kernel()) return fail("cannot-start");
  gpu->set_cache_config(grid->name());
  const auto before=gpu->global_cycle();
  // Direct synchronous launch bypasses stream-queue/host launch latency.
  gpu->launch(grid);
  std::printf("GATE3_LAUNCHED uid=%u\n",uid);
  unsigned ticks=0;
  progress(gpu,grid,0);
  while (gpu->active()) {
    if (ticks>=100000u) {
      // Full pipeline dump itself segfaulted on the previous run. Retain
      // the bounded safe snapshot and explicit failure marker instead.
      progress(gpu,grid,ticks);
      return fail("event-loop-limit");
    }
    ++ticks;
    gpu->cycle();
    gpu->deadlock_check();
    if (gpu->cycle_insn_cta_max_hit()) return fail("configured-limit");
    if (ticks==1 || ticks==10 || ticks==100 || ticks==1000 || ticks==10000)
      progress(gpu,grid,ticks);
  }
  gpu->deadlock_check();
  if (gpu->cycle_insn_cta_max_hit()) return fail("configured-limit-after");
  const auto done=gpu->finished_kernel();
  const auto cycles=gpu->global_cycle()-before;
  std::printf("GATE3_COMPLETION expected_uid=%u actual_uid=%u cycles=%llu ticks=%u\n",
      uid,done,(unsigned long long)cycles,ticks);
  if (done!=uid || !cycles || !grid->done()) return fail("completion");
  if (gpu->finished_kernel()!=0) return fail("extra-completion");
  gpu->print_stats(stream);
  gpu->memcpy_from_gpu(output.data(),b,output_bytes);
  std::printf("GATE3_OUTPUT");
  for (auto x:output) std::printf(" %u",x);
  std::puts("");
  for (unsigned i=0;i<threads;++i)
    if (output[i]!=input[i*expected_stride]+input[2048+i*expected_stride]) return fail("output-oracle");
  gpu->update_stats();
  delete grid;
  std::puts("GATE3_PASS");
  return 0;
}
