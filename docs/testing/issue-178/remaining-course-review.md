# Remaining practice and advanced chapters — shared design guide review

Baseline main 66b7c50: the 18 core lessons are already reviewed and merged.
This review covers the other 36 canonical routes, from independent practice
to distributed scaling. Apply the shared guide: Python-programming experience
is a prerequisite, CUDA relationships are the learning goal, and navigating
the UI is not part of the goal.

## Shared findings and decisions

- **Before:** the authored model started at “No row revealed yet” or required
  selecting a coordinate, slice, bin or block and repeatedly pressing Next.
  Some model state followed the Python case from outside the visualisation.
  **After:** a fixed worked relationship appears on entry, with a complete
  worked calculation where appropriate. Comparisons reveal the whole
  calculation once instead of stepping through predetermined rows.
  The calculation never changes the editor. Distinguish calculations,
  simulator output and native measurement.
- Real independent choices matter: choosing a different input/problem opens
  a distinct saved Python program. It never changes the fixed diagram.
  Required task, editor, prediction, Run and Console form the local path.
  Retire the two jump controls. Direct code edits are the normal path;
  admitted patterns and preparation/undo remain available for help or recovery.
- Distinct analytical problems remain selectable inside a bounded box,
  including independent checked answers and hypothetical inputs. No second
  editor or pretend Run. All steps for the selected problem stay together.
  Changing a checked answer invalidates the result. Separate notes and program
  predictions retain their save identities. The independent resource
  worksheet remains because a new numerical budget is the exercise, not
  navigation of an authored example; its inputs and effects are bounded.
- Preserve domain constraints, blank-kernel submissions, functional checks,
  full inputs and outputs, bounded admission, accepted recipes, native links,
  notebook export and recovery. PTX is available where learners interpret it.
  Launch dimensions are primary evidence in coverage tasks, secondary elsewhere.
- Visual relationships rather than components: compare alternative mappings
  and budgets side by side, show dependent phases in order, group contributions
  and ranks, show the launch and invalid cells together. A phone screenshot
  revealed table-heading overlap and compaction overflow; fix wrapping.
  Alternatives are not presented as sequential steps.
- Frontend Design and Instructional Design were not available as installed
  skills; their reviews were performed directly using the shared guide.
  No native GPU timing, allocation, scheduling or correctness claim is made.

## Per-route audit

The baseline excerpts below are from the rendered 390 CSS-pixel pages.
The fixed visual answers the relationship question in each lesson; the actual
program, complete calculation and independent task supply the detail.

| Route | Baseline wording or state | Fixed relationship |
|---|---|---|
| mastery-rectangular | “Choose a global thread coordinate (x, y). The row is y and the column is x. The model describes the selected source and its logical launch.” | Cover both axes. |
| mastery-adversarial | “Choose an Independent case. Start with blank kernels, make your own submission and run it. After an attempt, a hint and teach-back question become available. Reading completion is ” | A correct-looking zero can hide a missing write. |
| mastery-volume | “Choose a cell in the selected slice. The row is y, the column is x. This is a logical source model, not physical thread movement.” | Flatten a 3D coordinate. |
| mastery-scatter | “Choose an output bin to see the signed inputs targeting it. These are source-defined contributors and reference values, not measured arrival order.” | Multiple inputs can contribute to one output bin. |
| mastery-block-choice | “Choose an Independent case. Start with blank kernels, make your own submission and run it. After an attempt, a hint and teach-back question become available. Reading completion is ” | Cover 70 elements. |
| mastery-hierarchical-reduction | “Choose a block to inspect its four input slots, padding and partial. This is a source-derived reference, not a measured execution order.” | Reduce within blocks, then combine partials. |
| mastery-stable-compaction | “Choose a block to inspect its flags, local ranks, preceding total and global prefix. This is source-derived reference arithmetic, not a measured trace.” | Preserve the order of kept values. |
| mastery-warp-eligibility | “One warp: predict unused slots before Next. Compare two warps and then the four-slot wait. Two warps do twice the work; compare unused issue opportunities, not equal-work runtime.” | Resident does not mean ready. |
| mastery-cache-reuse | “Direct mapped: predict the result of address 4 after 0 (one line). Next, 0 and 16 conflict in set 0. Compare Two-way at the same capacity, then Three lines. Inspect the reason, evi” | When two addresses compete for a cache slot. |
| mastery-mixed-precision | “Near one: predict 1 + 2⁻¹¹ added to −1 before and after rounding. Near 2048: predict 2049 − 2048. Try Odd halfway (2051), Running total and Small term; predict each addition before” | Rounding before addition can lose a difference. |
| mastery-registers | “No row revealed yet.” | A finite register budget limits residency. |
| mastery-primitives | “No row revealed yet.” | Participation masks select lanes. |
| mastery-streams | “No row revealed yet.” | Dependencies constrain overlap. |
| mastery-benchmark | “These are invented teaching samples, not measurements. Compare kernel-only and end-to-end intervals separately. Predict before revealing rows, then reject the mismatched boundary a” | Compare matching timing boundaries. |
| mastery-roofline | “No row revealed yet.” | Two ceilings limit the throughput model. |
| mastery-mma | “No row revealed yet.” | Accumulate an outer product. |
| mastery-gemm | “No row revealed yet.” | Reuse an operand across output cells. |
| mastery-attention | “No row revealed yet.” | A new maximum changes the normalization. |
| mastery-kv-cache | “No row revealed yet.” | Query heads can share key/value heads. |
| mastery-routing | “No row revealed yet.” | Count, scan, place. |
| mastery-instruction-dependencies | “No row revealed yet.” | A dependent result cannot issue early. |
| mastery-atomic-ordering | “No row revealed yet.” | Publish data before the flag. |
| mastery-buffer-lifetimes | “Select a buffer to inspect its allocation, aliases and free dependencies.” | Peak storage depends on overlap. |
| mastery-graph-replay | “No row revealed yet.” | Replay amortizes setup. |
| mastery-quantisation | “Prediction (required before reveal)” | Quantise and reconstruct. |
| mastery-inference-accounting | “Prediction (required before reveal)” | Prefill and decode have different dependencies. |
| mastery-moe-execution | “Prediction (required before reveal)” | Pack by expert, combine by token. |
| mastery-inference-capstone | “Prediction (required before reveal)” | Feasibility comes before preference. |
| jetson-memory | “Prediction (required before reveal)” | Integrated and discrete memory paths. |
| jetson-power | “Prediction (required before reveal)” | Integrate power over time. |
| jetson-edge-inference | “Prediction (required before reveal)” | A smaller representation must still be accurate. |
| jetson-capstone | “Prediction (required before reveal)” | Decide within multiple limits. |
| distributed-partition | “Prediction (required before reveal)” | Different splits require different combines. |
| distributed-topology | “Prediction (required before reveal)” | Transfer cost follows the enabled route. |
| distributed-collectives | “Prediction (required before reveal)” | Distinguish reduce and gather. |
| distributed-scaling | “Prediction (required before reveal)” | The slowest rank and serial work matter. |

## Verification and preservation

- Build covers all 54 canonical route identities; new modules and styles are
  included in the offline release manifest.
- The production tests for retired coordinate buttons, navigation jumps and
  Previous/Next steppers are superseded by a responsive journey matrix:
  all 36 routes, 320/390/820/1440 CSS pixels, both themes. It switches distinct
  Python cases, checks stable worked diagrams and source/prediction/Run/Console
  order, compares full calculations with accepted scenario data, checks
  independent wrong and correct answers and invalidation, and checks
  focus, target sizes and diagram gaps. Existing staged oracle, real
  execution, export and recovery tests remain.
- Baseline captures: /tmp/remaining-before; review captures:
  /tmp/remaining-final (local evidence, not deployed assets). Inspected
  phone/tablet contact sheets and individual model and task screenshots.
  Cramped row cards and overlapping table labels prompted revisions to compact
  tables, constant-value grouping and wrapping.
- Functional tests execute WASM/GPGPU-Sim programs and compare complete
  results, case/run identity, independent work and downloaded source.
  Scalar MMA remains a real runnable reference, not verified Tensor Core
  execution. Benchmarking, atomic ordering, graph replay, inference
  accounting/capstone, Jetson and distributed models remain calculated-only.
- Native hardware and independent learner evaluation remain unverified.
  Hosted CI status is reported separately.

### Local verification

- Canonical matrix: 288 route/viewport/theme journeys, with all available
  calculation cases and checked-answer journeys at every viewport/theme.
  The initial matrix passed; the final geometry sweep after table and
  diagram refinement reports no root overflow or application errors.
- Real programs: architecture, performance, AI scalar, advanced and
  inference integration runs passed; cooperative and extension cases were
  rerun after replacing their obsolete continuation-button geometry
  assertions. The isolated independent budget worksheet test also passed.
- The independent advanced/inference note-transaction and wrong/correct
  answer checks passed. The Numba compilation and GPGPU-Sim runner test passed.
- Offline and exact learner work/export checks are retained in the test
  suite. Native hardware and external learner testing are not claimed.
