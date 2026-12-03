# AI inference engineering — staged batch 8 (#160)

**STAGED, not deployed.** Accepted base: `5e253ae902b97980261f11c3966c3f8e7b207497`. D released #160 after the verified 41-lesson publication. All writes are isolated to this directory; no shared shell, runner, production catalog, CI, package, or build changes. GPT-6.2; actual variant/effort unknown.

## Integration manifest (separate D-authorised A integration only)

| Proposed route | Model module | Prerequisites | Capability |
|---|---|---|---|
| mastery-quantisation | quantisation.mjs | mastery-mixed-precision, mastery-gemm | Calculated; scalar reconstruct candidate, pending WASM |
| mastery-inference-accounting | inference.mjs | mastery-kv-cache, mastery-roofline, mastery-gemm | Calculated only |
| mastery-moe-execution | moe.mjs | mastery-routing, mastery-gemm | Calculated; scalar combine candidate, pending WASM |
| mastery-inference-capstone | capstone.mjs | three new routes, mastery-benchmark, mastery-buffer-lifetimes | Calculated only |

Add in that order after prerequisites. Existing mixed precision teaches FP16 input rounding/accumulation; this batch adds signed int8 range, clipping, scale granularity and metadata. GEMM teaches reusable work; KV already covers cache grouping and capacity, so inference adds per-step causal work, read/write/weight reuse and prefill/decode dependency. Routing already packs stable token IDs; MoE adds top-k capacity and weighted recombination. Benchmark/roofline/lifetimes supply measurement boundaries, selected traffic and live capacity. New capstone applies both error and capacity constraints rather than repeating those lessons. Proposed slugs are not published routes.

`chapters.mjs` exports routes, chapters, capability, cases, executionSource, executionExpected, browserCases, admit and mountModel(root,lab). For each functional candidate, import the fixed fixture and exact-source admission; no arbitrary kernel claim. Build worked, safe negative and held-out blank from the fixed source generator; reference variants remain separate, and held-out output is not displayed before assessment. Do not enable Run/Console until actual browser acceptance and D review. For calculated-only routes mount only the model (no editor or fake Run). Preserve the intended course save/undo/recovery/offline/export and completion contracts when integrating, and verify them on the resulting production head. Staged model UI intentionally keeps its temporary prediction state local; persistence is a separate shell integration responsibility.

## Acceptance index

- Quantisation: signed ties-to-even, clipped endpoints, two scale granularities, zero-range guard, held-out values and metadata. Worked and comparison outputs are calculated; candidate reconstruct multiplies already-quantised **int32** by a scale and stores FP32; it does not execute int8 quantisation/storage.
- Inference: causal query–key counts, one-layer logical KV read/write and weights, prefill/decode timeline, batch and GQA, equality boundary and single-token case. Hypothetical roofline; no attention/KV GPU retry or physical bytes/latency.
- MoE: top-1 vs top-2, deterministic ties, capacity/drop without renormalisation, empty expert and stable weighted combine. Candidate combines precomputed accepted rows by original token ID, not actual router/distributed communication. Exact dyadic scalar outputs, not production model accuracy.
- Capstone: independent high-precision dot reference, memory/error constraints, counterexample, multiple accepted justified choices and infeasible case. Grade numerical choice first; teach-back rubric: show both limits, explain alternative, falsifiable workload, same reference/device/config, warmup, synchronization, repetitions/distributions, baseline, units and timing boundary. Free-text reasoning is human assessed; no claim of automatically grading an open explanation. Optional native benchmark omitted rather than falsely claiming execution.
- Shared staged UI: native case buttons, nonblank prediction required before Next; whitespace, clearing and reset lock reveal, one local Previous/Next/reset, hidden independent answers until checked, no connector diagrams or animation. First-use terms and model assumptions visible. Keyboard/touch/44px targets, 320/390/820/1440 in light/dark, Lesson 1 screenshot comparison and actual screenshot inspection pending. No native, physical device, real AT or learner trials.

Versioned reference links are in each chapter (ONNX QuantizeLinear v21, OSDI 2024 DistServe, Switch Transformers JMLR 2022, CUDA Best Practices 12.8.1). These inform the concepts; the small fixtures, capacity policy and selected traffic model are original explicit teaching assumptions, not claims about those systems.

## Evidence / one bounded execution handoff

`model-evidence.json` contains actual independent checks (see record count in the archive) in connector V8 with exact source blob identifiers and raw expected/observed calculated values. The source wrapper removes ESM declarations and supplies namespaces; this is not Node/Chromium/WASM/native execution. `oracle-checks.mjs` uses separate nearest-grid, enumerated attention-pair, expert-first and integer-scaled dot references. The test suite also checks the exact admitted source/negative cases and challenge gates. Full Node ESM, browser, PTX and UI execution are **pending**. D preflight correction: scalar cases pair exact worked, safe-negative and held-out fixtures with matching selected code (blank for independent challenges). Both arithmetic omissions have explicit prediction/comparison tasks and independently checked outputs.

D: preflight the branch and approve a single execution-only A handoff. A: use the exact PR head in an isolated checkout/worktree with existing dependencies/runtime, no changes to production or shared files, no new workflows or paid runners. Commands from repo root (record exact HEAD and versions):

```sh
git rev-parse HEAD
node --version
npm --version
npm run build
node --test docs/curriculum-expansion/ai-inference-batch-8/model.test.mjs
E160_EVIDENCE=/tmp/e160-wasm-NEW node --test docs/curriculum-expansion/ai-inference-batch-8/browser.test.mjs
E160_UI=/tmp/e160-ui-NEW node --test docs/curriculum-expansion/ai-inference-batch-8/model-ui.test.mjs
```

Use new absolute output directories (must not exist); use existing browser setup. WASM harness submits exactly 8 full programs to the existing first-value editor/runtime, exports and checks submitted source identity, verifies fresh persisted run/source/case, stdout, launch report, expected/reference distinction and PTX if available; archive full raw outputs, exact sources and versions, including failures. No speculative simulator fixes, #152 retry or additional runtime. UI harness checks 32 chapter/viewport/theme journeys and saves screenshot index including pinned Lesson 1 references at 390/820. Inspect actual screenshots and compare against Lesson 1, record any visual/teaching gaps and report to E/D. If a scalar candidate is unsupported retain raw failure; D/E may explicitly downgrade to calculated-only instead of inventing execution.

E has no checkout or network route to GitHub from local container; connector API performed commits and V8 evidence. No Node ESM, browser, native or CI acceptance is asserted here. PR remains draft until exact-head acceptance evidence is reconciled; D alone reviews/merges. Production integration/publication is separate.
