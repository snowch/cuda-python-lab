# Memory and execution review (Lessons 5–7)

Scope: uncommitted candidate based on main `0560b30` after the four-lesson
foundation redesign. Apply the shared guide (including relationship-first
diagrams, visible source, learner tax, prime space and point-of-need tools)
and the course-specific guide. Learner prerequisite: Python functions, loops,
arrays; CUDA host/device, launches, blocks, global indices, bounds checking
and grid stride from Lessons 1–4. Reviewed prior audit register and the
built chapter, including its preceding and following lesson links.
Dedicated frontend/instructional-design skills were not installed; the
corresponding review was performed directly.

## Review and preservation map

| Lesson/learning question | Original finding (rendered page) | Candidate and preservation |
|---|---|---|
| 5 — What is copied between host and device, and what is read/written each launch? | “Follow the starter program” is a ten-step source/diagram player; “Choose two launches with Copy on every launch, then correct the unnecessary copies” introduces multiple selectors, code generation, undo, timeline and a nested reasoning disclosure before prediction. Byte counts are obscured by the workflow. | Fixed eight-element host/device picture: two 32 B uploads, one 32 B download, 16 reads and 8 writes per launch. New `device_array` explained with its code; existing guard and launch shown adjacent. Directly add a size print and duplicate the one launch. Observe 96 B of requested array payload for each experiment, not physical transfer metrics. The complete previous larger-case, resident/every-copy policy proposals, timeline, steps and native investigation remain at `#investigate/transfers`. |
| 6 — Why can neighboring lanes read one sector but write eight? | “Try changing the stride (distance in words between neighboring lanes) or the base” and “For the 8 × 32 case, choose block (0, 0) and compare lanes 0 and 7” introduce multiple independent controls, selected lane, quiz, model case, actual case and show-writes disclosure. Learners need to remember that these do not all change Python. A scheduler summary is premature. | Fixed first-eight-lane diagram: input word offsets 0–7 share sector 0; output offsets 0,8,…,56 touch sectors 0–7. With sector-aligned arrays, full warp reads four, writes 32. Explain `cuda.grid(2)`, guard, transpose and tuple launch alongside exact source. Replace the full matrix print with a short column probe; calculate lane 8's read/write sectors independently. Correct values are not evidence of coalescing. Original row-major address explorer, alignment/stride quiz, edge case, scheduler, native profiler and model selectors remain at `#investigate/coalescing`. |
| 7 — Why does ordering the same signed values change mixed warps? | “Tap a lane or use the arrow keys” and “Check lane counts and masks” require managing lane selection, hidden masks, case choice, count edit and preparation actions. PTX lines and reconvergence caveats compete with the actual branching relationship. | Side-by-side static 2 × 32-lane maps show alternating versus grouped signs, defined source paths, two mixed versus zero mixed warps, with real source excerpts. Replace array print with counts of negative outputs per block. Insert one sort line before the device copy; values and kernel remain unchanged. Observe the per-block counts in Console. No timing or actual issue-order claim. Individual lanes, exact masks, original grouped fixture, preparation controls, PTX and native timing investigation remain at `#investigate/divergence`. |

Before/after: measured baseline worked-section heights at 390 CSS px were
1904, 4490 and 2089 px (Lessons 5–7). The old worked diagrams exposed 2,
89 and 66 buttons/selects/disclosures; additional experiment controls were
outside those sections. The candidate has zero interactive controls inside
any worked diagram, two direct instructions per experiment, no required
case selector or guided-task menu, and one primary Run action. Optional
recordings (including earlier fixture caveats), advanced cases, native
profiling and supporting exact notebooks are available from the diagnostic
routes, not interleaved with the core reading path. The full actual editor,
prediction, resource references, completion and next lesson remain. Editor
tools preserve recovery/export; failures and stale work are actionable.
Fresh transfer case uses eight elements; existing larger-case work stays
open with a visible notice and an explicit switch, not silently discarded.

## First-use dependencies

- Lesson 5: float32 size (four bytes), requested payload and device-only
  allocation before counting/duplicating a launch. NumPy nbytes explained
  where the print is requested. Separate array reads/writes from copies.
- Lesson 6: warp/lane, row-major layout, word offset, aligned sector and
  input/output shapes before address comparison. Show the mapping before
  source syntax; define tuple dimensions and their use in the visible
  kernel/launch excerpts. Physical traffic depends on instructions/cache.
- Lesson 7: branch, source path and mixed warp before considering throughput.
  Show conditional code and its sign-preserving output; teach counts beside
  the exact print. Sorting reorders the same values rather than changing them.
  Detailed scheduling, predication and profiling remain separate from the
  main experiment, with no claim that a functional run measures divergence cost.

## Preview and verification

Routes: `/?review=memory#lesson/transfers`, `#lesson/coalescing`,
`#lesson/divergence` with the same query. Their normal Next/Previous links
preserve the candidate query. Normal no-query pages remain unchanged until
acceptance. Case IDs and persisted source keys are unchanged.

`tests/memory-execution-review.test.mjs` covers 30 route/layout combinations
(320×568, 390×844, 820×1180, 1440×900 and 844×390 in both themes), local
source/explanation adjacency, no page overflow, connector endpoints/labels,
fixed lane addresses, optional-route preservation, actual repeated simulator
runs, exact notebook exports after reload and saved larger-case recovery.
The new normal notebook retains native preflight/runtime and exact current
source, with direct task instructions. If exported code is edited, a separate
starter allows replay without overwriting the export. Intentional custom edits
may be unassessed by the authored reference checker; inspect the printed
values or counts. Detailed original notebooks remain accessible in the
diagnostic lab.

Actual functional evidence: 8-element affine result
`[1,1.75,2.5,3.25,4,4.75,5.5,6.25]`, copied sizes `32 32 32` for
one and two launches (the source requests 16/8 then 32/16 reads/writes).
Transpose column prints `[1. 2. 3. 4. 5. 6. 7. 8.]`. Branch counts print
`16 16` and `32 0` after sorting. GPGPU-Sim produces these outputs;
sector counts and warp memberships are source calculations, not observed
hardware metrics. No native hardware timing or learning-effectiveness
claim.

Captured full rendered articles, fixed examples, expanded references and
editor tools (390/820), actual Console results, and before/after full pages
in `/tmp/memory-review`. Inspected phone/tablet/desktop screenshots in
light/dark, corrected narrow warp card alignment, local code wrapping and
removed secondary resource clutter. Geometry assertion complements visual
inspection; no real-device touch or independent assistive-technology test.

Final 390 px worked sections measured approximately 1128, 1416 and 1226 px.
The final combined memory/foundation test run passed 5/5, simulator runner
suite passed 1/1; the older transfer/coalescing/divergence/interaction/style
and workbench regression batch passed 19/20 on first run. Its sole failure
was reading the course outline before the links rendered under concurrent
test load; the same foundation check passed in isolation, and a precise
link-readiness wait was added and passed in the final combined run. All
three simplified exports passed nbformat validation and Python syntax
checks. Full course npm test is deferred until the preview is accepted;
no commit or publication at this stage.

## Re-review optional investigations against the dashboard antipattern

The learner flagged the original independent model UI (case, block x, block y,
count lanes, tile selection and show-writes actions) even though it was behind
an optional investigation link. Shared guide [PR #8](https://github.com/snowch/course-and-lab-shared/pull/8)
now explicitly rejects requiring configuration to reconstruct an authored
worked example. Relocation alone is not a simplification.

The earlier preview's three optional dashboards have therefore been replaced
in the same `?review=memory` candidate. The no-query course remains the
historical comparison until acceptance. Each investigation has its own
question, directly visible fixed examples, exact Python edits, current
local evidence, and one return-to-lesson card. No model case/dropdown,
lane selector, preparation workflow, repeated completion or dashboard
is required. The complete editable source and previously saved case IDs,
predictions, exports and recovery are preserved. A previously saved alternate
case is offered only in Editor tools; if a different case is open, a visible
notice offers the fixed example's case without silently changing saved work.

| Investigation | Dashboard disposition and preserved learning |
|---|---|
| Repeated transfers | Two aligned fixed copy sequences show what changes and stays fixed. Directly insert the three redundant copies between two identical launches. The actual local result shows launch count, copy request count and payload from the worker trace; the trace JSON is still downloadable. This is an observed request comparison, not physical memory-bus traffic or a timeline of GPU execution. Larger saved cases remain recoverable and input sizes can be explored in Python. |
| Sector boundaries | Present the exact 5 × 13 edge block (1,1) directly. Lanes 0–4 map to row 4, columns 8–12, read words 60–64 in sectors 7 and 8; other lanes are guarded. Show word→sector grouping and write offsets with no hidden answer. Static stride/alignment comparisons plus the arithmetic formula preserve independent address calculation. Run the actual narrow transpose and print its five values. Scheduling is already taught later in the architecture curriculum; removed the unrelated scheduler dashboard from this prerequisite path. |
| Warp paths | Display exact negative-path masks for the two arrangements directly; the complementary mask follows because all lanes are active. Retain actual predicate/branch lines and the full PTX in local post-run evidence. Add/remove the input sort in Python and compare paths and emitted code without case toggles or lane selection. Do not equate PTX, source masks and native scheduling. |

Both main and optional notebooks use the same established runtime and retain
the exact open source, with a separate fixed starter only when replay is
needed. Their instructions follow the corresponding two direct tasks.
Native profiling prerequisites are named; earlier recordings state the
fixture they depict. The previously available video, full notebook runtime,
native investigation and real source are not removed.

Verified actual optional edits: resident case 2 launches, 2 upload requests
(64 B), 1 result request (32 B), 96 B total; repeated copies 2 launches,
4 upload requests (128 B), 2 result requests (64 B), 192 B total. Both
produce the same printed array. Downloaded trace JSON has two launches
and a complete record. The edge transpose prints `[61. 62. 63. 64. 65.]`.
Branch counts 16/16 and 32/0 are printed by the actual program; compiled
PTX excerpt is present after each run and withdrawn when source changes.

Added regression for 30 optional route/layout combinations (all four widths
plus short landscape, both themes): no interactive controls inside worked
examples, no stale selectors in required path, no document/table overflow,
aligned fixed comparisons, correct return route/spacing, and expanded
references, recordings and native resources. Together with main-preview
checks this covers 60 route/layout combinations; actual screenshots and
Console results under `/tmp/memory-redo/`. Inspected actual 320/390 phone,
820 tablet and 1440 desktop states, both themes, and fixed narrow table
readability, code wrapping, return link spacing and keyboard focus after
explicit saved-case selection. Full course regression remains for acceptance,
not a claim of native GPU timing or independent learner validation.


## Canonical promotion

The learner accepted the six pages for main. The normal lesson and investigation
routes now render these examples without a query switch. The three replaced
dashboard entry points are no longer shipped. Saved case-specific programs and
predictions remain available, including the alternative authored fixture through
Editor tools in the optional investigations. Existing numerical model tests
remain; the obsolete dashboard interaction assertions are replaced by fixed
diagram geometry, direct editable tasks, every authored fixture export and
execution, exact source/trace checks, and saved-case recovery. The original
lesson-batch checks still exercise held-out edits and real simulator evidence.

Native checks: notebook validation (9 tests), 17 PTX kernels plus native tile,
fusion, debugging kernels and optional compiler lesson passed. No native GPU
execution is claimed.

Canonical browser checks: 28 of 29 targeted checks passed initially, including
all five memory chapter tests, every authored notebook export, recordings and
the responsive matrix. The older batch test timed out waiting for its first
grid-stride result after navigating indirectly to the investigation; it now
opens the investigation directly and checks the selected case before running.
The complete batch actual-run test passed on retry across all four topics,
including offline transfer trace export and held-out edits. The all-fixture
browser runner also passed. Full-course CI is the remaining release check.
