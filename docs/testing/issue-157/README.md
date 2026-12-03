# #157 — Production acceptance evidence, implementation A

Dependency: #155 / PR #156 accepted head `0d0eb15cb1a93f2a7372e718e25a815ed5f7a0b8`, merged main `c2fc38f052ef2b8ae0386d2d5ff1d43d78c3bf04`. The working clone used the accepted stage tree (CLI authentication unavailable); connector-created production commits use actual merged main as parent. Every production source tree matched the local Git tree exactly. The final tested source `ae24ba803c4788a7d577b3637ccbf204f77f33f2` / remote source `72e6ade4c9267d85380f20ce852359040306687b` has identical tree `5433cdd07e2221d7980c3935d303772d29512002`. Subsequent commits add a supplemental test and evidence only. Local build metadata naturally identifies the local commit, not the remote commit. Required exact-head CI is separate. GPT-6.2 Astra extra-high is recommended in #157; actual runtime variant/effort cannot be independently verified here.

## Evidence files

- [Asset and screenshot manifest](manifest.json): 21 real compiler/runtime/runner assets are byte-identical to accepted-stage and prior published builds; five staged model modules byte-identical to accepted source. 88 screenshots with SHA-256.
- [Exact scalar identity](fixture-identity.json): staged and production source comparison, actual run IDs, launch reports, full Console output and PTX hashes for eight runs.
- Complete raw artifact archive, including actual .py, .ipynb, .ptx, screenshots and JSON (all 32 responsive journeys, 41 offline routes, 8 zoom journeys, upgrade records, complete run ledger, logs). Download all numbered parts to one directory, then:
  ```sh
  cat evidence.tar.gz.part-* > evidence.tar.gz
  sha256sum -c evidence.sha256
  tar -xzf evidence.tar.gz
  ```
  The four individual screenshots adjacent to this README are convenient previews of actual Chromium screenshots, not generated mockups.

## Per-chapter acceptance

| Chapter | Visible first-use explanation and local action | Evidence |
| --- | --- | --- |
| Instruction dependencies | Operand availability before issue; latency vs throughput, ALU/MEM resources; choose serial/pair then reveal tick/ready/issued/waiting/completed rows; unseen two-resource answer gate. Equal sums not timing or SASS. | `functional/runs.json`: worked [15,15], safe negative, held-out, blank; exact accepted source and one launch each; actual PTX; `layout/layouts.json`, worked and held screenshots; staged independent oracle tests. |
| Atomic ordering | P is payload, F flag; release/acquire, both atomic and scope match before asking permitted outcomes; model shows program order/edges, scope mismatch and held-out defined outcomes. | `layout/layouts.json` every scenario including wrong answer gate and admitted answer; no editor, Run, Console or export. Notes and completion survive reload/offline. |
| Buffer lifetimes | Allocation, alias, last consumer, free ordering; KiB and live vs reserved before overlap/repair; select buffer, reveal rows; unseen last-consumer dependency and 6144-byte peak. | `functional/runs.json`: two launches per exact scalar source, full dtype/shape, safe negative, held-out, blank; models separate from actual scalar results. All layout states and offline runs. |
| Graph replay | Host submission/setup distinguished from device work; hypothetical costs and strict win (equality not a win), fork/join and no-win; local answer gate. | All cases in `layout/layouts.json`; no GPU execution UI; model-only note and completion offline. |

The staged full introductions and domain assumptions moved into a visible section immediately after the model; duplicate heading, prereqs, stale pending notice and staged evidence disclosure removed. Production concise first-use definitions precede interaction. Original staged model math is directly imported; no second staged-site shell. Local prediction/check precedes reveal; independent scalar hidden-reference tasks suppress worked recipe/model. Asset identity is not evidence of native concurrency, scheduler timing, GPU graphs or allocator execution. No hardware trace is shown for calculations.

## Verification results

- Actual Chromium 156: production eight scalar journeys, 12 actual launches, full output/shape/dtype, source/case/run and PTX records; export .py/.ipynb, exact admission/rejection, stale-result and save/undo/reload, wrong and blank assessment separated. 2/2 tests. Functional runs were collected before final prose and native Contents wait corrections; exact source/fixture/runtime identity rechecked. Final production layout/offline test had 2/2 passes: 32 responsive journeys (320/390/820/1440, both themes, reduced motion, keyboard and touch, 44px sampled controls, no root overflow), all 41 offline routes and two fresh GPGPU-Sim runs. 
- Actual Chromium 159: 8 emulated CSS 200% zoom journeys, local focus and no root overflow; 1/1. CSS zoom is not physical browser/device zoom. Actual runner and shared-style regressions 4/4, including compiler and real simulator; browser version 159.
- Upgrade actual prior published release 37 routes -> candidate from clean source `1c4dbbe718cf7f17b2fb5eeb62f87872b43783c7` (later changes limited to definitions and native Contents wait): draft, selected case, core prediction, notebook, 24 mastery routes and offline navigation preserved. 1/1.
- Accepted independent model oracle Node tests 14/14 (ties, scopes, invalid dependencies, overlap, equal costs, no-break-even). Python notebook suite 9/9; 36 core and 100 mastery/advanced notebook validations. Existing native compiler check 17 PTX kernels plus optional native tile/fusion/debugging/compiler-lab checks; no physical hardware execution.
- Full `npm test` launched on source plus supplemental test commit; not yet complete at evidence freeze, no green claim. Required single full exact-head CI gate on PR remains pending. Initial failed local attempts are retained in archive; fixed missing output directory, model scenario delegation and asynchronous native Contents opening before repeat successful verification.
- Human screenshot inspection: atomic 320 light, instructions 390 dark, lifetimes 820 light, graph 390 dark, Lesson 1 390 dark. Lesson 1 has immediate code/Previous/Next/What; our model starts from a concise hypothetical question and direct model case buttons, one step pair/reset/count, textual rows, separate real workbench at task jump. No arrow connectors introduced. 390/820 both themes Lesson 1 comparison captures in archive. No physical mobile device, assistive technology, audio, native GPU, or learner-efficacy claim. Design/instructional skill not available in session; direct review of staged and production prose/sequence, focus, hierarchy and screenshot evidence performed.

No simulator repair, new backend, paid runners or modifications to the staged E branch. D independently reviews and merges only after current-head CI and later verifies live publication.
