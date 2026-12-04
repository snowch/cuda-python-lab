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

## Evidence and acceptance status

- `model-evidence.json`: 207 independent hand-derived checks with observed and expected values. E executed exact chapter/helper/oracle sources in connector V8; A subsequently ran the unchanged Node ESM oracle (exit 0, 207/207, record-level match). Absolute tolerance 1e-12.
- [A's authorized execution report](https://github.com/snowch/cuda-python-lab/pull/165#issuecomment-7401994555), [raw logs, failures, screenshots and checksums](https://github.com/snowch/cuda-python-lab/tree/c008d52ae7f4c97a78a0f5c3631f950abf15dd66/docs/testing/issue-164-execution) and local `execution-evidence.json` record exact tested head `8bcda8d218c83fed4d9fe93c7046d772c1354e9c`, source identities and coverage. Build exit 0. Original staged browser harness exit 1 after 8 journeys; separate-context diagnostic completed 20 before a target crash, then serializing the reference capture before creating the stage page completed remaining 12/12 (exit 0). 32 distinct journeys across diagnostic runs, **not an unmodified full browser pass**. 120 scenarios, 472 revealed rows, 624 geometry samples, 8384 target samples, min 57.109375 × 44 CSS px, no sampled overflow. Wrong/blank gates, equivalent answers, keyboard Enter/focus, touch emulation, all steps, edit invalidation/reset checked.
- E adopted the serialized reference/stage context correction on the same branch, restoring the original full matrix (all widths/themes, unchanged assertions). No chapter, shared adapter, oracle, production or model source changes. Corrected full harness not executed by E; D determines targeted exact-head revalidation. The raw evidence remains attributed to A's actual tested head. CI must be green on the final head.
- A's authorized one-shot replay at `fdf58771d3a2ee1cc553818ee0aa1b893dc86f39` built successfully but exited 1 after 16/32 (320 and 390 both themes). The earlier navigation problem was resolved; 820-light Lesson 1 reference target crashed. Host process pressure observed, not proven causal. [Raw replay evidence](https://github.com/snowch/cuda-python-lab/tree/dd241f4792ce0ff63f58ca6091a7e5733e017185/docs/testing/issue-164-replay). Prior green CI and 32 split journeys do not establish a clean replay.
- E now uses one aggregate test invocation with eight sequential isolated Node/Chromium/server workers, one per width/theme; original browser assertions remain unchanged in `model-ui-worker.mjs`. No retries, filters or skipped reference captures in the aggregate. It requires exactly 32 unique journeys and 156 screenshots, retaining each worker's stdout/stderr, exit status and directory (even on failure), with aggregate JSONL and screenshot index. New harness is source-reviewed only, not executed; D must authorize a bounded replay on a healthy host.
- A inspected actual stage captures and built Lesson 1 at 390/820 in both themes. Mobile initial assumptions take vertical space; retain essentials but use compact task grouping and production theme/state styling during separate integration. Recheck saved work, undo, export, offline and actual routes there. No native, simulator, real AT or learner efficacy claim. Applied AGENTS/design guide directly; external design/instructional skills unavailable/unverified here. No connector diagram geometry (no arrows).

### Reproduce using existing dependencies, only if D authorizes targeted verification

From repository root at the exact reviewed head, in an isolated checkout:
```sh
git rev-parse HEAD
node --version
npm --version
npm run build
node --test docs/curriculum-expansion/jetson-batch-9/model.test.mjs
E164_UI=/tmp/e164-ui-NEW node --test docs/curriculum-expansion/jetson-batch-9/model-ui.test.mjs
```
Use a new absolute output directory, retain all raw logs/exit statuses/screenshots including failures; do not claim a pass until observed. No new workflow/paid runner, production writes or native execution. D owns review and guarded merge; #107 native remains separate, #152 deferred.
