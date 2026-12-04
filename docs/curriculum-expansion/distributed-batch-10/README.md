# Multi-GPU and distributed computing — batch 10 / #167

**Staged only; not deployed.** Pinned D-authorized main `e3aa6f3391bc91b5e9a4041b6e5b2d21b0f7b396` (PR165 staged Jetson). No dependency on A's #166/PR168 production work; no shared paths modified. GPT-6.2 variant/effort unknown.

## Integration manifest (separate D-authorized production PR)
| Proposed route | Module | Prerequisites / extension |
|---|---|---|
| distributed-partition | partition.mjs | mastery-buffer-lifetimes, mastery-streams, mastery-inference-accounting: ownership, ordering, live storage → rank partition, reconstruction and fill/drain |
| distributed-topology | topology.mjs | transfers, mastery-streams, distributed-partition: transfer bytes and ordering → directed routes and startup/serialization |
| distributed-collectives | collectives.mjs | mastery-hierarchical-reduction, distributed-partition, distributed-topology: reduction and dependency boundaries → rank participation, snapshot ring |
| distributed-scaling | scaling.mjs | mastery-benchmark, mastery-roofline, preceding three: hypothetical ceilings and measurement boundaries → same-work comparisons and memory tradeoffs |

Use `chapters.mjs` exports `chapters, routes, capability, mountModel(root,lab)`, four model modules and `numeric-answer.mjs` with the existing mastery calculated-only adapter. Do not integrate the test-only HTML. Register in order after accepted Jetson integration, actual route links, navigation/progress, lesson references, build/offline asset list, saved prediction/result state and completion; verify current intended save/undo/offline/export separately on production head. Staged local answers do not persist; no editable Python, fake Run/Console, WASM or physical measurement for this calculated-only batch. Do not change shared runtime to support the models. Prior #107 native and #152 simulator repairs separate.

## First-use / chapter acceptance
- Partition: introduce rank, replication, row vs feature axes and original shape before asking for output; show 1/2/4 ranks, unequal counts, empty feature slices, ordered concatenation vs elementwise sum. Pipeline example has three microbatches/four stages, explicit dependencies and idealized instantaneous transfers. Input/weight/partial-output bytes are named payloads, not peak memory. Independent seven-row case grades ownership counts and reconstruction.
- Topology: define rank vs link, peer capability, directed sequential host staging, startup and serialization units before comparing cases. Ordered hop rows are the accessible textual path diagram (no SVG/connector geometry); each step states sender and receiver, exact bytes, startup and serialization. No hardware detection, overlap or inferred link aggregation. Independent smaller message, no path and zero-size boundaries.
- Collectives: introduce contracts with concrete two-rank example; ring sends snapshots, never reads partially updated values. With payload B = 4 × length bytes and p ranks, each step sends B/p bytes per rank, 2(p−1) steps total; aggregate sent = 2(p−1)B. Each rank receives the same amount as it sends. Divisibility required; p=1 and empty arithmetic identity; exact bounded integer sums not GPU float traces. Matching order/count/dtype matters; independent four-rank sums/volume.
- Scaling: define strong/weak scaling, baseline, efficiency and throughput before task. Explicit serial + maximum rank compute + sequential communication; no overlap. Same-work baseline may not fit, ratio then mathematical only. Separate memory/traffic comparison of data/tensor/pipeline; held-out straggler and budget; optional native investigation plan and falsification require human review, no hardware prerequisite. The comparison assumes only weights + activations, not true peak memory.
- Direct case buttons, prediction before reveal, one local Previous/Next count, reset, edit invalidation, visible assumptions and textual rows. No drawn connectors; avoid a redundant graphical selector. External instructional/design skills not verified available; applied AGENTS/design guide directly. Actual screenshots, built Lesson 1 comparison, real AT/human learning and native evidence pending. Vendor documentation references are versioned conceptual references, not installed capability claims.

## Evidence
`model-evidence.json`: 551/551 checks from exact fetched model/helper sources, connector V8 with only import/export declarations adapted. Closed-form partition output, independent direct CPU ring sum, per-step send/receive membership, hand-calculated transfer and scaling cases, invalid/boundary checks and equivalent/wrong/blank assessments. Initial partition source parse failed on an invalid computed property key; corrected before this run. Node ESM and browser not run by E: no accessible git checkout (network DNS failed); A's execution host reserved for #166. No fabricated execution. Exact source IDs in ledger. Staged test adapter derived from accepted PR165 harness; test-only HTML not a second course.

### Single bounded execution request (D authorizes first; healthy isolated checkout only)
At the exact reviewed PR head:
```sh
git rev-parse HEAD
node --version
npm --version
npm run build
node --test docs/curriculum-expansion/distributed-batch-10/model.test.mjs
E167_UI=/tmp/e167-ui-NEW node --test docs/curriculum-expansion/distributed-batch-10/model-ui.test.mjs
```
Use existing dependencies and new absolute output directory. Preserve exit statuses and raw logs including failures. Eight sequential fresh process workers (width/theme), 32 distinct chapter journeys, 22 scenarios × 8 plus 32 worked and four Lesson 1 screenshots = 212 screenshots. Aggregate verifies exact membership, scenario coverage, geometry, touch emulation, keyboard, prediction/answer gates, reset and edit invalidation; writes SHA256SUMS. Inspect actual screenshots including Lesson 1 side by side at 390 and 820 in both themes. Report source IDs and actual image notes, retain partial failures; do not count split diagnostics as full pass. No repeated attempts/paid runners/new workflows, no A branch changes. D alone reviews and merges; no READY_FOR_REVIEW until evidence and exact-head CI established.

## #170 production integration (Agent A)

Historical staged status and preliminary evidence above remain attributable to E.
D accepted #164/#166 and released #170 after one bounded live Lesson 1 smoke; see
`docs/testing/issue-170/smoke`. Production registers the four routes in order
after Jetson; all are calculated-only and use the existing lesson shell with
persistent case-specific explanation, completion and work export. The model
answer remains intentionally local/resettable.

Corrections: the seven-row count exercise remains; the independent ownership
audit now requires identifying duplicate ID 3, missing ID 4, repair rank 2
while retaining rank 1, replacement ID 4 and ordered concatenation. The
independent oracle checks counts, ID membership, repair, invalid inputs and
wrong/equivalent answers. The directed topology uses vertically separated
node/edge rows, clear arrow direction, active-hop text, bytes and distinct
zero/unreachable states; no connector crosses an object. The ring displays
rank cards with before/after chunk values and directed sends/receives; the
textual trace below is retained. Both visualizations read the same numerical
model snapshots and only reveal after prediction/check.

The original staged aggregate is retained and extended with every intermediate
topology/ring state, not replaced by production assertions. Production reuses the
same source models with actual lesson navigation, extra capability checks,
identical model row assertions and intermediate captures. External UX and
instructional-design skills unavailable in this workspace; reviewed AGENTS.md
and course design guide directly. No native execution, actual assistive
technology, or learner-effectiveness claim. #107 separate, #152 deferred.
