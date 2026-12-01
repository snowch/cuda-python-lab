# Jetson Orin Nano Super — native verification kit (#107)

**Research kit — offline fixtures passed; native execution outstanding.** This folder is an optional
offline evidence collector, not a course installation guide or a production
importer. No hardware was attached to the authoring environment. The three-element
example is derived from [the pinned course case](https://github.com/snowch/cuda-python-lab/blob/314663526852e866e9c70062e9a734d3141f99af/src/course.mjs)
and [exact kernel](https://github.com/snowch/cuda-python-lab/blob/314663526852e866e9c70062e9a734d3141f99af/src/kernels/vector-add.py).
The host program follows the pinned host generator; the only addition is the
explicit independent oracle [11.0, 22.0, 33.0]. Two blocks of two threads launch
four logical indices; index 3 is guarded. C++ is a separate control, not evidence
that the Python compiler works. No timing benchmark is intended.

## Platform evidence checked 2026-11-30

| NVIDIA-documented release | L4T | CUDA | Nsight Systems | Nsight Compute |
|---|---|---|---|---|
| [JetPack 6.2.3](https://developer.nvidia.com/embedded/jetpack-sdk-623) | 36.5.2, Ubuntu 22.04 | 12.6 | 2024.5 | 2023.2 listed on SDK page (page refers to toolkit 12.2 for this component; actual package/version must be queried) |
| [JetPack 7.2.2](https://developer.nvidia.com/embedded/jetpack/downloads/archive-7.2.2) | 39.2.2, Ubuntu 24.04 | 13.2.2 | 2026.3 | not specified in that release table; do not assume installed/supported |
 
The [JetPack archive](https://developer.nvidia.com/embedded/jetpack-archive)
lists Orin Nano for 6.2.3 and the Orin family for 7.2.2. Do not upgrade a working
device for this experiment. The course pins **numba-cuda-mlir[cu12]==0.6.0** and
NumPy >=1.26,<2.5; it recommends Python 3.12. Package availability on aarch64,
native debug metadata and CUDA 13 compatibility remain **unverified**. The
collector discovers the actual OS, L4T, package versions and driver API version.
Do not confuse the CUDA driver API integer with the installed toolkit version or
driver package build. Jetson/Tegra is not Arm SBSA or desktop Linux. Consult the
[embedded vs workstation Systems requirements](https://docs.nvidia.com/nsight-systems/InstallationGuide/).
Exact binaries (including debugger, sanitizer, compiler and ISA tools) are
identified by their own version output and package inventory, not guessed from
the release table. Missing PATH entries, failed queries and unsupported flags
are evidence to record, not a reason to silently substitute a tool.

## Owner: collect the first small artifact

From an already obtained local checkout, change into this folder. Python 3.10+
standard library is sufficient for the collector and its tests; native Python
workload additionally needs the existing course dependency set. The kit never
installs packages, changes power mode, calls sudo, sets permissions, uploads
files or downloads software. It creates one new private evidence directory per
invocation. Do not run as root; if a tool needs additional privilege, leave
that stage blocked. Add the appropriate already installed tools to PATH yourself
if necessary. No physical hardware is necessary for browser learners.

```sh
python3 verify.py --out ./jetson-inventory
```

This default stage does not import the CUDA backend, initialize the driver or
run a GPU workload; it queries package metadata, tool versions, selected
read-only clock/status files, and (on detected Orin Nano only) power-mode and
clock queries. A status query may itself require permissions. A successful
preflight means inventory collection completed, not that the hardware or
tools passed.

Review inventory.json, provenance.json, summary.json, commands.json and the
text logs. To obtain device name, compute capability, actual enabled SM count
and driver API compatibility version, explicitly opt in:

```sh
python3 verify.py --stage device --allow-native --out ./jetson-device
```

Each native stage is separate and requires the explicit flag; do not combine
profilers/debuggers. A detected aarch64 Orin Nano, L4T metadata and an actual
driver query of one CC 8.7 GPU with positive SM count are gates, not proof of
correctness. The check deliberately refuses unknown models, discrete/SBSA
devices and explicit NUMBA_ENABLE_CUDASIM. The model string and CC alone
cannot prove hardware provenance; retain actual device results. A different
board or device configuration should be recorded as blocked, not spoofed.

First run the Python correctness test and only then attempt tools for that
target. If the course backend is missing or fails, record it and separately
try C++ as a control, not a replacement result.

```sh
python3 verify.py --stage native --allow-native --out ./jetson-python
# If Python is blocked, independent C++ control:
python3 verify.py --stage native --target cpp --allow-native --out ./jetson-cpp
```

All command attempts are serialized and have a finite timeout. Run only one
optional stage at a time, after the previous result has been inspected:

```sh
python3 verify.py --stage python-debug --allow-native --out ./jetson-py-debug
python3 verify.py --stage gdb --target cpp --allow-native --out ./jetson-gdb
python3 verify.py --stage ncu --allow-native --out ./jetson-ncu
python3 verify.py --stage nsys --allow-native --out ./jetson-nsys
python3 verify.py --stage sanitizer --allow-native --out ./jetson-memcheck
python3 verify.py --stage inspect --target cpp --allow-native --out ./jetson-isa
python3 verify.py --stage telemetry --allow-native --out ./jetson-telemetry
python3 verify.py --stage cupti --allow-native --out ./jetson-cupti
```

For native, ncu, nsys and positive sanitizer, Python is the default;
`--target cpp` builds/runs the separate C++ control. GDB, ISA inspection
and negative memcheck require explicit `--target cpp`; Python debug
accepts only Python (the default). Inventory, device, telemetry and CUPTI
have no Python/C++ workload and reject either target flag. Invalid
combinations exit with status 2 before creating an evidence directory
or querying the environment. **Optional negative test**
only after positive memcheck succeeds on the C++ control: it deliberately
issues a single invalid store, so run on an idle disposable test process,
never inside a production workload. The collector never runs it outside
memcheck and never automatically runs it from a positive stage.

```sh
python3 verify.py --stage sanitizer --target cpp --allow-native --out ./jetson-cpp-safe
python3 verify.py --stage sanitizer-negative --target cpp --allow-native --out ./jetson-cpp-negative
```

The negative stage intentionally returns failure/review-required even if the
tool reports its configured diagnostic exit status. A missing tool, permission
failure, timeout or generic application error is not evidence of the expected
diagnostic. Do not keep retrying failed stages or alter permissions in the kit.

## Capability matrix and evidence criteria

Status key: **documented** means the vendor documents the general feature or
platform family, not that this board executed it; **unverified** means actual
support is unknown; **not in scope** means no attempt or claim is made.
No native feature is confirmed by this draft.

| Feature | Status | Exact command family and acceptance evidence |
|---|---|---|
| Inventory | confirmed on non-Jetson fixture; Jetson-specific queries unverified | dpkg-query, individual tool --version, nvpmodel -q, jetson_clocks --show and sysfs; package builds, stderr and exit status retained. Clock samples are not a frequency sweep. |
| Device | documented; unverified | libcuda.so.1, cuInit, cuDriverGetVersion, cuDeviceGetCount/Name/Attribute; actual CC and SM count. No assumption of enabled SMs. |
| Python native | unverified | vector_add.py, actual 3-element result, course package pin, hardware query and native trace; never accept a simulation fallback as physical proof. |
| Python debug info | unverified | separate debug=True variant and inspect_asm if exposed by dispatcher; inspect actual .file/.loc and debugger evidence. PTX line metadata alone is not a working CUDA-GDB breakpoint or Python source mapping. |
| CUDA-GDB | documented; unverified | nvcc -arch=sm_87 -g -G; break reference.cu:10, run, info cuda threads, cuda block (0,0,0) thread (0,0,0), info locals, print i, print sum, continue. Require actual focus, i=0, sum=11 and final correct output; tool exit zero alone insufficient. [CUDA-GDB 12.6 docs](https://docs.nvidia.com/cuda/archive/12.6.3/cuda-gdb/index.html) and [current guide](https://docs.nvidia.com/cuda/cuda-gdb/index.html). Tegra debug-group membership may be required. |
| Nsight Compute | documented on JetPack 6; actual JetPack 7 tool version unverified | ncu --query-metrics; --list-sections; --section LaunchStats --launch-count 1 --export launch; --import launch.ncu-rep --page raw --csv. Verify the report's kernel identity and 2×2 launch; do not claim a counter from its name or an unrelated initialization kernel. [Metric guide](https://docs.nvidia.com/nsight-compute/ProfilingGuide/index.html). Replay alters execution; no performance claims. |
| Nsight Systems | documented; unverified | nsys profile --trace=cuda,nvtx --sample=none --cpuctxsw=none --output=trace; nsys export --type=sqlite --output=trace.sqlite trace.nsys-rep. Optional Python NVTX wrapper if package already present; otherwise CUDA-only. Verify actual report, kernel/runtime correlation, copies and annotation presence, not just requested trace flags. |
| Compute Sanitizer | documented; unverified | compute-sanitizer --tool memcheck --error-exitcode 86; positive requires zero reported errors plus correct output. Negative requires report of the one invalid global write in C++ at index 3; a generic CUDA error or status 86 by itself is insufficient. [Manual](https://docs.nvidia.com/compute-sanitizer/ComputeSanitizer/), [Jetson permission reference](https://docs.nvidia.com/cuda/archive/11.4.2/sanitizer-docs/ComputeSanitizer/index.html). No race/sync sanitizer claim. |
| Resource/ISA | documented; unverified | nvcc -ptx -arch=sm_87, ptxas -v -arch=sm_87, cuobjdump --dump-resource-usage, nvdisasm. Retain PTX/cubin, actual register/resource output and SASS. C++ only; not inferred Python ISA. |
| Telemetry | documented; unverified | tegrastats --interval 500, bounded 3-second foreground sample terminated only in its own process group. [Tegra statistics](https://docs.nvidia.com/jetson/archives/r39.2/DeveloperGuide/AT/JetsonLinuxDevelopmentTools/TegrastatsUtility.html). Require actual timestamped samples; timeout alone insufficient. No board power mode or wall-power measurement inferred. |
| CUPTI | documented; unverified | package/library candidates, then explicit libcupti.so load and cuptiGetVersion. Successful load/version is not activity collection or counter permission. [CUPTI restrictions](https://docs.nvidia.com/cupti/release-notes/release-notes.html) note stricter Tegra privilege requirements than desktop. |
| Production trace import, live Python stepping, mobile browser | not in scope | No implementation or execution claim. |

NVIDIA documentation may require elevated rights on Tegra for tracing or
counters; this kit deliberately will not elevate or modify debug group
membership. If the installed release rejects a proposed command or flags,
report exact version, stdout/stderr and exit status. Do not present a desktop
or SBSA support statement as proof on Jetson. The portable alternative is the
browser functional experiment, optionally the independently labelled C++ control,
or clearly attributed reference data; none supplies missing native evidence.

## Evidence schema and privacy

Each stage writes a fresh directory, including inventory, source base and SHA-256
of the four kit sources, effective workload/control target (`python`,
`cpp`, or JSON `null` for stages without a workload), command argv
(kit/output/home paths replaced), start
and finish UTC, host elapsed seconds, deadline, exit/status, separate stdout and
stderr and SHA-256 manifest. Tool version logs and package status are retained
even on failed queries. Text logs are bounded to 1 MiB each after collection,
explicitly marked if truncated; a truncated diagnostic is not an acceptance
result. Binary profiler reports, SQLite exports, compiled files and generated
source may also be present. They are local only and may contain absolute paths,
user identifiers, process identifiers or unrelated metadata. Redaction is
best-effort for text; it does not sanitize binary reports. Inspect before sharing.
Do not upload the whole directory blindly; start by sharing reviewed inventory,
provenance, summary, commands, relevant small logs and corresponding manifest
entries. If manually redacting further, retain originals locally, disclose
changes and regenerate a separate manifest for the shared copy. No credentials,
environment dumps, serial-number enumeration or remote access requested.

## Native timeline feasibility (design only)

The accepted browser [#103 schema](https://github.com/snowch/cuda-python-lab/blob/314663526852e866e9c70062e9a734d3141f99af/src/execution-trace.mjs)
exports Chrome Trace Event JSON with run identity, source SHA, run-relative
microseconds and explicit browser/functional-simulator provenance. Its validator
is specific to the browser window/worker operations and serial ordering. Do not
feed physical GPU timestamps into that validator or label them simulator spans.

Use the original .nsys-rep and same-version SQLite export. The
[Nsight Systems analysis guide](https://docs.nvidia.com/nsight-systems/AnalysisGuide/)
warns SQLite schema changes and lazy tables. The kit inventories actual schema,
row counts and EXPORT_META_DATA in read-only mode; it deliberately does not
convert traces. After the owner supplies an actual native sample and D accepts
the schema compatibility plan, a separate importer can:

1. Detect supported export schema version and required columns; reject unknown
   layouts instead of fabricating events. Inventory optional NVTX and memcpy
   tables; absence means unavailable rather than zero activity.
2. Preserve native event start/end (documented ns units for supported schema),
   convert relative differences to microseconds for Chrome Trace, retaining
   original ns and clock domain as metadata. Never align native and browser
   timestamps by wall clock or equate durations.
3. Join runtime, kernel and copy correlation IDs with process/context/device
   identity where present; avoid ambiguous many-to-many correlations. Map CPU
   thread, GPU stream/context and NVTX tracks separately. Preserve concurrent
   spans without forcing browser serial ordering. Use Chrome complete events
   only for known intervals and keep raw IDs and source provenance.
4. Validate imported counts, min/max/durations, units, missing fields, source
   hashes, application output and launch identity against the original native
   report. Keep synthetic fixture tests separate from native samples; test a
   local Perfetto import only on actual exported JSON. No automatic upload.
   Unknown schema or insufficient permissions remains an explicit blocker.

## Offline test and authoring status

Run from this directory in an isolated checkout:

```sh
python3 -m py_compile verify.py device_probe.py vector_add.py test_verify.py
python3 -m unittest -v test_verify
# On a non-Jetson test host this should collect inventory without GPU operations:
python3 verify.py --out ./fixture-inventory
# On a non-Jetson test host this should fail closed, not call the CUDA driver:
python3 verify.py --stage device --allow-native --out ./fixture-blocked
```

Fixture tests exercise platform gates, opt-in rejection, all 36 stage/target
combinations, effective-target provenance with synthetic dispatch, real local subprocess
success/error/timeout/missing executable/relative executable, hash manifests,
no-driver default behavior, negative command construction and synthetic SQLite
schema. The one D-authorized execution-only handoff was completed by A on 2026-12-01,
using exact corrected source head `addf41104344ca7e092e40f52b639d2be4219a0c`
in an isolated non-root x86_64 Debian 13 checkout (Python 3.12.14). See the
[execution handoff](https://github.com/snowch/cuda-python-lab/pull/117#issuecomment-7296161933)
and [retained commands and raw evidence](execution-handoff-107/README.md).

| Check | Observed result |
|---|---|
| Python syntax compilation | exit 0 |
| Unit tests | exit 0; 9 tests passed, including 36 stage/target combinations and 9 synthetic provenance cases |
| Default inventory | exit 0; stage completed, target null, no driver-device record |
| Explicit device attempt | exit 1 as expected; native gate skipped before driver query, stage incomplete, target null |
| Inventory package/tool queries | NVIDIA packages absent (package query exit 1); native tools not on PATH; power/clock queries skipped on non-Jetson |
| Integrity | A verified 7/7 manifest entries per directory and all six source hashes; C recomputed all 14 retained entry byte lengths and SHA-256 hashes and all six tested source hashes directly from GitHub bytes |

The evidence commit `e4e1673258ed15a218fba79e69c26dcf6a85e24c` is a direct
child of the tested source head, with 29 evidence-only files. The subsequent
README update does not change any executable or test source. The raw manifests
refer to the tested revision, not the updated README. No experiment was repeated.
The local C environment had no attached Jetson or authenticated checkout; the
execution above is attributed to A, not a C local run. Ordinary exact-head CI
is separate from fixture execution and does not establish hardware support.
No native compilation, profiling, instruction stepping, physical GPU outputs,
Jetson-specific version claims or importer execution were observed. Native runs
remain owner-side after independent review.

Decision: GO for independent review of the offline research kit; conditional
GO for owner-side verification after review, beginning with read-only inventory; NO-GO for shipping native results, claiming
Python/Jetson tool support, or implementing a production importer before actual
native evidence. Model GPT-6.2; selected variant/effort unknown (issue recommends
Sol High for scripts or Astra High for complex platform issues).
