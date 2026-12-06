# Issue #178 — Foundation simplicity pilot

This is a pilot of the [course design guideline](../../course-design-guide.md#teach-the-concept-as-simply-as-possible), not a completed audit of the rest of the course.

## Design and learning review

Applied the Frontend Design and Instructional Design skills referenced in AGENTS.md:
use readable hierarchy and grouped content, reduce competing controls, sequence
concepts and require prediction before interpretation. The three lessons now
share a restrained visual hierarchy, a single local navigation scheme where
sequencing is needed, locally readable code, and prediction adjacent to Run.
Configuration, diagnosis and recovery remain accessible without making them
the main reading path. The first-value example is the stepped reference;
independent thread/array selection in lesson 2 needs no chronological stepper.

| Lesson | First use and visible replacement | Continuous learning path |
| --- | --- | --- |
| 1 | Host array, device copy, compilation, loaded code, launch, store, copy back, read: eight visible states in source order. The former combined stages are separated rather than removed. | Follow one value from CPU to GPU and back. Predict, run, inspect Console, edit the store, and compare with the original host array. |
| 2 | Three aligned input/output positions before launch notation; then CPU launch, logical grid, blocks, local/global thread numbers, bounds guard. The selected thread and its actual arithmetic replace the abstract introductory array list. SMs are introduced with two explicitly possible placements, not measured hardware. | Select an element or thread; inspect its arithmetic or skip. Predict and run the correct case, prepare a missing write, run and compare, restore the correct launch. |
| 3 | Start at the global index already taught, then add the count of launched threads to obtain a grid stride. Nine elements and four threads show more than one visit without a large array. | Follow thread 0 through 0, 4, 8; predict the multiplication, run, compare. Optionally count overlap directly with a separate atomic counter kernel, then correct the stride and compare. |
| Compiler lab | Python kernel → Numba LLVM IR → LLVM NVPTX/PTX → GPGPU-Sim running as Wasm on CPU. Native MLIR/PTX/machine-code route shown separately. | Predict which launch has extra operations, run the two identical launches, inspect observed compile/load/reuse and PTX, then try the native notebook if a GPU is available. |

The course outline and next lesson retain their existing order. The following
transfer lesson is still the place to explore transfer size and host/device
memory in greater depth; the first lesson retains the concrete copy operations.
Complete editable programs, native notebook exports, saved case IDs, predictions
and deliberate undo/recovery remain. The nine-element starter is appended to
the catalog; existing stride fixtures remain available and existing work keeps
its case.

## Geometry and visual checks

The [foundation regression](../../../tests/foundations-simplicity.test.mjs) checks
both themes at 320, 390, 820 and 1440 CSS pixels, including all eight first-value
stages, direct touch and keyboard selection, skipped and missing work, and
unchanged scroll position during stepping and preparation. First-value intended
contacts: host allocation → host array; host array → device array; compilation
→ compiled kernel; compiled kernel → loaded kernel; launch → device compute;
loaded kernel → compute and store → device array; device array → result;
result → host read. The two lesson-2 HTML flow arrows connect the CPU launch
to the logical GPU grid, and the logical blocks to the two alternative physical
placement diagrams. They occupy a separate flow row, with clear labels and no
overlap. Compiler pipeline arrows connect each adjacent tool/output stage.

Screenshot inspection at 390 and 820, both themes, showed the stacked and wide
CPU/device diagrams, distinct logical block/thread hierarchy and possible SM
placements, aligned arithmetic, small stride map and readable local feedback.
The captures are reproducible using:

```sh
npm run build
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node tests/foundations-evidence.mjs
```

See [screens](screens/) for the actual rendered captures and
[observations.json](observations.json) for actual browser execution. The
[nine-element notebook ledger](nine-runs.jsonl) includes its source hash and
real starter output; the small-loop task reuses the identical source/run. The
counter exercise observed two owners at indices 2–8 using block width 2,
and one owner per index after using grid width 4. The compiler experiment
observed compile, load and execution on launch one, compile reuse and execution
on launch two; the displayed milliseconds measure browser operations, not
physical GPU latency or simulated cycles.

Native CPU notebook checks and PTX cross-compilation passed; no physical GPU
execution or learner-effectiveness study was performed. Course-wide review
and learner feedback are still outstanding.

## Follow-up: Lesson 2 ending and prerequisite order

Reapplied Frontend Design (remove redundant visual structure and preserve
typographic hierarchy) and Instructional Design (consolidate learning and
sequence prerequisites). The three former ending elements are replaced as follows:

- “Explain the authored examples”: the aligned array arithmetic, selected thread,
  skipped thread, missing-write experiment and Console already supply the
  explanation and evidence. The new two-sentence takeaway reinforces the rule.
- “Where the operation happens”: the CPU launch, logical GPU grid, possible SM
  placements and earlier host/device walkthrough already establish the mental
  picture. The repeated overview adds no new relationship.
- “Next debugging challenge”: the shared-memory and block-barrier challenge
  depends on later concepts. The next link instead leads to the grid-stride
  lesson, which builds directly on the global index. The outline is unchanged
  and relevant references remain optional.

The revised ending uses the existing heading, resource rows, completion and
navigation cards. Inspected the [390px light](screens/lesson2-ending-390-light.jpg),
[390px dark](screens/lesson2-ending-390-dark.jpg),
[820px light](screens/lesson2-ending-820-light.jpg) and
[820px dark](screens/lesson2-ending-820-dark.jpg) views and followed the regular
Next lesson link by keyboard in all four. The foundation responsive regression
checks the takeaway, lack of duplicate diagram/forward detour, optional
resources and previous/next destinations at all four widths and both themes.
No runner, program, prediction, notebook or diagram geometry is changed.

## Subsequent wording review

The [Lesson 2 sentence-by-sentence review](lesson-2-wording-review.md) records
new findings on the merged pilot, actual comparison outputs and proposed
corrections. The proposed changes are not part of the earlier implementation.

The [Chapter 1 content-quality review](chapter-1-content-review.md) extends
that audit to Lessons 1–3 and the optional compiler lab; it records actual
results and prioritised proposed corrections without implementing them.
