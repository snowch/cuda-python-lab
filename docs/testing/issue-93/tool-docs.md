# Official CUDA tooling references checked 30 Nov 2026 UTC

- [CUDA-GDB 12.8.1](https://docs.nvidia.com/cuda/archive/12.8.1/cuda-gdb/index.html): HTTP 200; sections `info cuda threads`, `info cuda blocks`, CUDA thread focus, Debug Compilation, Using CUDA-GDB on Jetson and Drive Tegra. These describe actual debugger capabilities, not a guarantee of debugging this Numba-generated program on every platform.
- [Nsight Compute 2025.1 Profiling Guide](https://docs.nvidia.com/nsight-compute/2025.1/ProfilingGuide/index.html): HTTP 200 (official versioned archive redirect); LaunchStats describes grid/block launch configuration, MemoryWorkloadAnalysis and Occupancy are distinct sections. Source-derived dimensions/product counts are not measured occupancy.
- [Nsight Systems 2025.1 User Guide](https://docs.nvidia.com/nsight-systems/2025.1/UserGuide/index.html): HTTP 200 (official archive); Timeline View and platform-specific Embedded/SBSA notes.
- [Compute Sanitizer documentation](https://docs.nvidia.com/compute-sanitizer/ComputeSanitizer/index.html): HTTP 200; memcheck, racecheck and synccheck descriptions.

Native toolkit/platform support varies, including Jetson and ARM64; no native tools commands or install requirements in the browser lesson. No native execution, debugger/profiler session or hardware measurement verified. Additional launch instrumentation and diagnostic capture need a separate bounded follow-up, then timing counters only after C's independent validation.
