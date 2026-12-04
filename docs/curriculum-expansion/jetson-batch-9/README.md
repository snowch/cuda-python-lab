# Jetson embedded computing — batch 9 / #164

**Staged, not deployed.** Base `ba8c2e081fd2790e606d885daef8c1a0cb65bcde`; [45-route acceptance](https://github.com/snowch/cuda-python-lab/pull/163#issuecomment-7397678201). Four chapter commits plus corrections/shared helper and acceptance files. All changes confined to this folder. GPT-6.2 variant/effort unknown. No GPU, simulator or native tests claimed or required for these calculated tasks.

## Integration manifest (D coordinates separate A production PR)

| Proposed route (not live) | Chapter module | Accepted prerequisites / overlap to avoid |
|---|---|---|
| jetson-memory | memory.mjs | transfers, mastery-buffer-lifetimes, mastery-streams: transfer byte counts, allocation lifetime and synchronization; extend to shared physical capacity, not reteach CUDA indexing |
| jetson-power | power.mjs | mastery-benchmark, mastery-roofline: fair timing and hypothetical ceilings; extend to sampled energy, module vs wall boundary and sustained measurements |
| jetson-edge-inference | inference.mjs | mastery-quantisation, mastery-kv-cache, mastery-buffer-lifetimes, mastery-inference-accounting: precision, KV storage and live buffers; combine reserve, workspace and correctness constraints |
| jetson-capstone | capstone.mjs | three new chapters and mastery-inference-capstone: existing error/capacity decision; extend to latency/energy limits, counterexamples and falsification |

Order as above, optional Part 4. Integration adapter uses the existing conceptual mastery model contract: `chapters.mjs` exports `chapters, routes, capability, mountModel(root, lab)`; each chapter exports title, prerequisite, intro, domain, reference, fixtures, scenarios (label, question, rows, optional check/hint/teachBack). All four are calculated-only. No Python editor, Run/Console, arbitrary-code simulation, device installation, or claims of live telemetry. Reuse actual accepted shell and model adapter, not a second site. Staged browser harness serves modules only for tests. Preserve intended save/undo/recovery/offline/export/reading completion and verify on integrated exact head. Temporary staged answers are local; integration must connect to intended persistence where applicable. Offline include all four modules, numeric-answer.mjs and shared interaction. No production files changed.

## First-use and acceptance map

- **Memory**: define physical DRAM vs logical allocation, distinct vs mapped buffers, ownership/sync, selected bytes vs real traffic before task. Explicit/mapped cases compare allocations under fixed assumptions; independent equality boundary and separate capacity fail. Mapped support, valid address, exclusive access and synchronization assumed; do not infer universal coherence, pointer alias or performance. No connectors/animation: a four-step textual timeline is the visual/accessible model.
- **Power**: define watt, joule, sample window, module/wall distinction and frequency first. Hypothetical irregular readings, trapezoidal integral, throughput, zero-work guard, non-finite and missing sample rejection. Clock/thermal observations alone do not establish cause; record comparable window and workload, separate warmup. Individual latency not inferred from concurrent throughput.
- **Edge**: define live storage, reserve, cache and workspace, reference dot product and rounding before the task. Numeric capacity/error independent equality case and counterexamples. Only two synthetic weights are used in the correctness probe, not a full model or accuracy benchmark. Quantised storage is assumed, not a physical allocation.
- **Capstone**: state constraints and units before selecting configuration. Independent infeasible and boundary tasks grade numerical choice and valid counterexample (multiple accepted). Free-text measurement plan and teach-back require human review, not machine-graded. Optional native step links #107; no device execution.

Versioned vendor sources: [CUDA for Tegra 12.6.3](https://docs.nvidia.com/cuda/archive/12.6.3/cuda-for-tegra-appnote/index.html), [CUDA Best Practices 12.6.3](https://docs.nvidia.com/cuda/archive/12.6.3/cuda-c-best-practices-guide/index.html), [Jetson r39.2 tegrastats](https://docs.nvidia.com/jetson/archives/r39.2/DeveloperGuide/AT/JetsonLinuxDevelopmentTools/TegrastatsUtility.html), [JetPack 6.2.3](https://developer.nvidia.com/embedded/jetpack-sdk-623). Versions document concepts, not installed support; actual versions/permissions/device outputs remain #107. Use existing [verification kit](https://github.com/snowch/cuda-python-lab/tree/ba8c2e081fd2790e606d885daef8c1a0cb65bcde/docs/research/jetson-toolkit), default read-only inventory and explicit opt-in telemetry only under kit gates. Do not upgrade a working device, install dependencies, change modes, use sudo or run a native workload merely to complete these lessons.

## Evidence and one bounded execution-only handoff

`model-evidence.json`: 207 actual independent hand-derived numeric and challenge checks (including 46 numeric-answer regressions), exact Git blob identifiers, observed/expected values. Evaluated fetched chapter sources in connector V8 after removing ESM import/export declarations and injecting the exact shared numeric parser. Not Node ESM, browser or native execution. `oracle-checks.mjs` and `model.test.mjs` reproduce them with installed Node; absolute tolerance 1e-12. Browser test derived from accepted batch-8 shared model harness, with 32 chapter×viewport/theme journeys, wrong/correct prediction (equivalent decimal/scientific notation must unlock reveal), reset, keyboard/touch emulation, all steps/rows, 44px targets, root overflow, screenshots and Lesson 1 side-by-side reference captures at 390 and 820. Actual rendered browser results and screenshot inspection **pending**. No native performance, assistive technology or learner tests. Applied design guide and AGENTS directly and reused prior interaction; external design/instructional skills not installed/verified here. No connector diagram geometry because no arrows.

E local checkout unavailable (git ls-remote could not resolve GitHub). D: preflight exact staged head, authorize A once for execution only; do not merge until independent review and exact-head green required CI. A: isolated worktree at exact PR head; existing dependencies/runtime, no new workflow/paid runner or shared changes. From repo root:
```sh
git rev-parse HEAD
node --version
npm --version
npm run build
node --test docs/curriculum-expansion/jetson-batch-9/model.test.mjs
E164_UI=/tmp/e164-ui-NEW node --test docs/curriculum-expansion/jetson-batch-9/model-ui.test.mjs
```
Use a new absolute output directory. Retain raw logs, exit statuses, screenshot index and actual screenshot inspection notes, including failures; send exact head and evidence to E/D. No speculative WASM/native tests for these conceptual routes. D decides on correction/acceptance; publication is separate. #107 remains native-blocked and #152 is deferred.
