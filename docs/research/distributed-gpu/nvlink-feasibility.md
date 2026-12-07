# NVLink and distributed CUDA Python: feasibility

Reviewed 2026-12-07. The desired client experience is ordinary, editable
Python and the same exported program run from a terminal or scheduler. Do not
make learners learn a simulator GUI, simulator-specific launch syntax, or
invented CUDA/NCCL APIs. Separate functional evidence from performance models.

## What is actually available

| Candidate | Evidence and implication |
| --- | --- |
| Current WebAssembly GPGPU-Sim port | The pinned [CUDA C++ Lab V2 assets](https://github.com/snowch/cuda-cpp-lab/tree/88237c7df5df7a71318f23f73f813c12435a837a/assets/cuda-workbench) expose module loading, buffer allocation/upload/download and kernel launch. In this lab `openDevice` constructs one independent simulator instance. There is no implemented cross-instance link or link timing interface. The two-device runner can preserve separate device memories and run actual compiled kernels, with synchronous host-staged messages. |
| Upstream GPGPU-Sim (dev, [c3eeb6d](https://github.com/gpgpu-sim/gpgpu-sim_distribution/tree/c3eeb6d19016960ab66789efdd8a3200cc30222a)) | [Runtime implementation](https://github.com/gpgpu-sim/gpgpu-sim_distribution/blob/c3eeb6d19016960ab66789efdd8a3200cc30222a/libcuda/cuda_runtime_api.cc#L198-L248) constructs a single GPU by default; [peer access](https://github.com/gpgpu-sim/gpgpu-sim_distribution/blob/c3eeb6d19016960ab66789efdd8a3200cc30222a/libcuda/cuda_runtime_api.cc#L4082-L4100) is unimplemented, and [cuMemcpyPeer](https://github.com/gpgpu-sim/gpgpu-sim_distribution/blob/c3eeb6d19016960ab66789efdd8a3200cc30222a/libcuda/cuda_runtime_api.cc#L5124-L5132) only prints a warning. Headers mentioning NVLink or peer APIs are not evidence of a simulator implementation. |
| Accel-Sim (dev, [7ba54de](https://github.com/accel-sim/accel-sim-framework/tree/7ba54ded60c4ba0083410c37d22d719166acd6dc)) | Its [README](https://github.com/accel-sim/accel-sim-framework/blob/7ba54ded60c4ba0083410c37d22d719166acd6dc/README.md#L28) puts multi-GPU/NVLink on the roadmap. The CUPTI NVLink byte metrics in its profiling tools measure hardware; they do not establish NVLink simulation support. Track this upstream rather than forking prematurely. |
| [ASTRA-sim 2.0](https://github.com/astra-sim/astra-sim/tree/4ce9ecfe746a3ee5fe47559a11d91644d641fa7f) | Models distributed workloads, collective algorithms, compute/memory/network, with pluggable components and Chakra trace input. Candidate separate research backend for system-level modeling, not a drop-in CUDA Python runtime or a validated NVLink implementation. |
| [MGPUSim](https://github.com/sarchlab/mgpusim/tree/19e9b81039c21b76feb6b9be203980a06208b363) | Multi-GPU performance modeling exists, but the README identifies its stable ISA as AMD GCN3 and NVIDIA support as not ready. Not a replacement for this NVPTX teaching runner. |

The pinned native Numba-CUDA-MLIR 0.6.0 package exposes
`cuda.select_device` and `cuda.gpus`; its device-array `copy_to_device`
supports CUDA memory as a source via its driver. Its current context also
exposes peer capability/access operations. These were inspected in the
installed package; cross-device execution must be verified on hardware.
See the [CUDA programming guide, multi-device systems](https://docs.nvidia.com/cuda/cuda-c-programming-guide/index.html#multi-device-system).
Peer access capability does not establish which physical link is used.

## Recommended progression

1. **Plain Python now.** Two independent functional GPGPU-Sim devices,
   selected by the existing `cuda.select_device(0/1)` API. Local kernels,
   allocations, explicit host copies, output comparison. Export the exact
   program and use `CUDA_VISIBLE_DEVICES=0,1 python distributed-partition.py`
   or `CUDA_VISIBLE_DEVICES=0,1 python distributed-collectives.py` on a
   compatible system (two visible GPUs). No new UI. Current examples use
   one host process; no claim of native concurrency or NCCL.
2. **Functional peer copy.** Start with a real Python client on two CUDA
   devices. Verify the native Numba peer context and device-to-device copy
   API, or use the standard CUDA Python binding `cuMemcpyPeer` if needed.
   Implement only that verified subset in the browser bridge. A peer-copy
   request must name source/destination device and buffer, validate bounds,
   shape and type, check directed peer capability, and copy source bytes to
   the separate destination memory. Unsupported routes must fail or use an
   explicitly selected host-staged route, never silently become peer links.
   The browser will marshal bytes between WASM memories; that physical
   mechanism is not NVLink. A receiving CUDA kernel must consume the copied
   values; test both directions, isolation, disabled routes and source
   mutation after copy.
3. **Modeled NVLink transport.** Keep the client source the same. Add a
   backend-side directed topology and event queue. Specify each route's
   startup latency, payload bandwidth, full/half duplex behavior, shared
   bottlenecks and queue contention. For a single uncongested transfer use
   `latency + bytes / directed_bandwidth`; serialize traffic sharing one
   direction. Separate PCIe host-staged hops and direct peer routes. Track
   message payload and model time, not browser wall-clock or actual GPU
   cycles. Use a fixed worked diagram and the existing Console in lesson 52;
   no topology-control dashboard. Compare the same copy under two explicitly
   declared configs. A single vendor-wide bidirectional GB/s headline is
   not a measured per-link directed application rate.
4. **Real rank processes.** For multi-node programming, use a normal MPI
   Python program (`mpi4py`), e.g. `mpiexec -n 2 python distributed.py`
   from a Bash script. Each rank uses its allocated local GPU; on two
   single-GPU Jetsons, both local device IDs are 0, distinct from MPI rank.
   On native multi-GPU nodes, NVIDIA NCCL handles GPU collectives (e.g.
   native CUDA/NCCL or a verified Python binding). Do not confuse MPI rank
   discovery, NCCL operations, NVLink transport and Ethernet. Browser
   support for actual blocking MPI/NCCL APIs requires independent rank
   execution and a message transport; today's single synchronous Pyodide
   worker cannot implement a blocking rank rendezvous merely by adding a
   Python import. Prototype rank workers and standard API compatibility
   separately, with export of identical source and an honest support
   boundary. Avoid pretending a browser Bash shell exists.
5. **Calibrate and validate before performance claims.** On a real two-GPU
   NVLink-capable system, inspect `nvidia-smi topo -m`, CUDA peer capability,
   and use [NVIDIA nvbandwidth](https://github.com/NVIDIA/nvbandwidth) for
   matched copy sizes/directions and [nccl-tests](https://github.com/NVIDIA/nccl-tests)
   for collective correctness/throughput. Fit latency and directional
   throughput to measurements; hold out sizes and bidirectional traffic to
   assess errors. A comparable PCIe-only system is a control. Two Jetsons
   can validate the Ethernet/MPI workflow, not NVLink. None of those
   measurements are available here. Native accurate timing, remote GPU
   loads/stores, overlap, coherence, NVSwitch routing and packet-level
   fidelity remain separate research gates.

## Decision

Implement peer-copy semantics and an explicit, parameterized link model at
the host/transport boundary first. Keep the functional GPGPU-Sim instances
unchanged. If upstream Accel-Sim provides validated NVLink support, evaluate
a pinned port and the required synchronization/cycle APIs. Do not advertise
an NVLink simulator by simply re-labeling host copies or OS elapsed time.

## Implementation follow-up

Lesson 52 now implements the functional peer-copy subset and parameterized
synchronous transport estimates from steps 2–3. See the [learner path and
verification](../../testing/issue-178/peer-transport-review.md). Native calibration,
full NVLink simulation and actual rank processes remain research work.
