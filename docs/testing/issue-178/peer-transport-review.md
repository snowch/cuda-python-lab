# Lesson 52: portable peer-copy client and modeled transport

Follow-up to the [two-device review](multi-device-review.md) and the
[NVLink feasibility investigation](../../research/distributed-gpu/nvlink-feasibility.md).
Apply the [shared execution backend portability rule](https://github.com/snowch/course-and-lab-shared/blob/main/docs/course-design-guide.md#execution-backend-portability).

## Learning flow and preservation

Before: a fixed topology calculation, followed by a separate model dashboard.
After: a fixed worked relationship (same 16,000 B payload, two link costs),
one editable CUDA Python program, its actual functional output and a separately
labeled transport estimate. All prior model cases, independent answers, saved
notes and topology arithmetic remain at Further calculation practice. Lessons
51 and 53 still teach partitioning and host-staged collectives; 54 remains a
scaling calculation. The course still contains 54 lessons.

The learner knows Python, GPU arrays, device selection and copies from previous
lessons. New terms and actions, in order:
- Topology: devices and their connections; peer access: a device can access
  another device's memory when supported. GPU 0 produces data, GPU 1 copies
  and consumes it. The fallback route passes through CPU memory.
- The worked figure replaces the text-only route calculation with two local
  device boxes, an inline direction arrow and a short paired cost table. The
  model inputs are declared: 1 µs and 50 GB/s, or 3 µs and 16 GB/s. An int32
  occupies 4 B; time in µs is startup plus bytes divided by (1000 × GB/s).
- The source uses normal Numba-CUDA-MLIR 0.6.0 calls: `cuda.current_context()`,
  `can_access_peer(0)`, `enable_peer_access(source_context.handle)`, and
  `received.copy_to_device(sent)`. The code comments explain the context
  and the fallback. The learner runs, halves N (predicts 8,000 bytes and
  1.16 µs), and checks both independent reference comparisons.
- Comparing connections genuinely changes the execution backend, not source:
  the optional existing Editor tools area contains one environment choice,
  with the selected connection shown beside Run. No required selector,
  alternate editor, automatic scrolling, or hidden code edits. A change marks
  the previous connection's results stale; a run captures the backend and
  binds its report to the run ID. No-peer mode exercises the real fallback.
- Native notebook and terminal export use identical Python. The notebook
  checks for two devices and explains that a fresh process/kernel is needed
  for repeated peer-access initialization. Native access capability and
  transport depend on hardware; no native execution is claimed.

Applied the linked Frontend Design and Instructional Design skills and the
shared guide: existing course palette and hierarchy, compact fixed comparison,
normal editable source and one Run action, prediction before changing payload,
feedback from actual program output. Removed a three-column table whose
headers broke midword at 320 px; a two-column calculation table communicates
the same costs. The only secondary control selects the backend and is not
required to run the default client. No SVG connector geometry applies (inline
text arrows). Review responsive evidence below.

## Runtime and evidence boundaries

The browser supports contiguous same-shaped, same-dtype device-array copies.
Cross-device copies require destination context selection and enabled directed
peer capability. The bridge reads the current source simulator bytes and
uploads them to the separate destination buffer. An already materialized
destination is updated in WASM; a lazy allocation receives the copied bytes
before its first kernel. The source is not aliased. Remote kernel-pointer
access, streams, NCCL, asynchronous peer copies and concurrent link use are
not implemented. The runtime profile specifies directed link latency and
bandwidth separately from Python; model time is the synchronous sum of
successful nonzero peer copies. Zero-byte operations contribute zero. No
physical wire traffic, GPU cycles, browser elapsed time, real NVLink, NVSwitch
or host-staged timing is claimed.

The model is configurable via the existing environment choice (declared
NVLink, PCIe, no peer connection); the transport implementation also accepts
per-direction latency/bandwidth configurations for testing/research.

## Verification

- In real Chromium, identical Python produced matching destination data and
  preserved source data under the two peer profiles. 16,000 B costs 1.32 µs
  versus 4 µs; 8,000 B costs 1.16 µs on the NVLink model. No-peer runs select
  CPU staging, preserve results, and do not report modeled peer time.
- Tested missing enable, incompatible shape/dtype, reverse-direction
  copying into already materialized destination memory, recovery, report
  identity, zero-byte model rules, directional access, and same-device copies.
- Seven editable-example paths retain previous model notes, exact Python and
  notebook export, recovery and offline replay. Responsive checks cover
  320/390/820/1440 CSS px, both themes; open tools and results inspected.
- Native pinned compiler cross-compiles the multiply kernel to SM 8.0.
  No physical two-GPU native system was available; native behavior and
  calibrated transport timing require hardware validation.

Screenshots: [mobile figure](screens/peer-transport/figure-390-light.jpg),
[wide figure](screens/peer-transport/figure-820-dark.jpg),
[environment tools](screens/peer-transport/tools-390-dark.jpg),
[NVLink run](screens/peer-transport/console-nvlink.jpg),
[PCIe run](screens/peer-transport/console-pcie.jpg),
[no-peer run](screens/peer-transport/console-disconnected.jpg).
