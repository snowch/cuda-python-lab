# Design, debug and tune kernels (Lessons 14–18) — review preview

Baseline: `1128a24`, Chapter 4 merged in PR #186. Candidate is local on
`codex/design-debug-tune-review-preview`, selected with `?review=design`.
The normal published routes remain unchanged pending learner acceptance.
Applied the canonical shared course design guide and repository-specific
learning and rendered-layout gates directly (no dedicated frontend or
instructional-design skill was available).

## Review and simplification decisions

The preceding lessons introduced indexing, coalescing, shared memory, barriers,
reductions, tiled computation and numerically stable arithmetic. Experienced
Python programmers should directly edit the real program rather than operate
an additional model dashboard. Read the actual built old routes at 390/820
CSS px, including their editor instructions and optional disclosures. Old DOM
counts (button elements not individually hidden, selects, details, including
controls within closed parents): gather 103/3/13, stencil 53/3/12, precision
17/3/13, synchronization 23/3/11, fusion 21/3/11. These are descriptive, not
a target in themselves; the learning-path cost matters.

| Lesson / original passage | Burden | Fixed explanation and preserved capability |
|---|---|---|
| Gather: “Reveal the dependencies and sectors”; “Use the trace to compare index reads, value reads and output writes separately.” | Full source and model selections before the learner can see the two-step indirect lookup. In the consecutive case the two indices happen to be equal, obscuring indirection. | Start with the existing spaced case. Follow thread 1 → indices[1]=8 → values[8]=108 → out[1]=108, and align the eight indices/outputs. Show the exact source and index-validity precondition. Edit one index to 3 and observe only output 1 change. Optional fixed consecutive/spaced sector comparison uses aligned 32-byte sectors with four-byte words, plus a repeated-index example. Run both patterns and replace indirect lookup with direct lookup. The original repeated-index inputs remain possible in Python. |
| Stencil: “In the shared trace select Block 1, then output 8.” | Hidden whole-block model and two selectors to locate the authored boundary; direct and shared cases are another switch. | Fixed side-by-side block-boundary tile slots, with halo values loaded independently from global memory. Show output 8 = 8+9+10=27; direct 46 valid global input reads vs shared 18, separately from measured performance. Main starts with the existing shared case and directly edits the uniform launch flag to compare direct reads. Optional 13-element case shows lane 5 supplying zero to out[12]; wrong halo value (zero) changes out[8] to 19, then restore. All threads still write and wait at barriers. Native timing remains secondary. |
| Precision: “Select a thread … Reveal the rounding steps”; “Explore the spacing just below the boundary (model only).” | Extra selections and reveal buttons to inspect a predetermined two-value arithmetic comparison. | Draw the actual adjacent float32 representables at 2²⁴ and exact midpoint; explain nearest/ties-to-even significand, not even decimal integers. Keep the adjacent just-below-boundary spacing and 2²³ case visible. Compare both actual threads and both addition groupings. Edit the two additions and verify [0,1]→[1,1]. Optional smaller integers show both groupings agree exactly, retaining the lesson that accuracy depends on inputs. Native float64 comparison stays available. |
| Synchronization: “Write four shared slots … Previous 1/3 Next”; choose full/partial block. | A stepper and changing scratch view require learner to remember state rather than reason about the producer. | Label four local lanes, global indices, shared slots, barrier, output positions and selected producer/consumer. In seven-output case lane 3 supplies −1 to out[6] even though it has no output. Safe fallback edit to −9 changes only that output. Optional eight-output case shows unused fallback and explicitly distinguishes a missing producer from a still-live lane bypassing the common barrier; exit alone is not proof of invalid barrier participation. These faulty scenarios are conceptual only, no executable faulty code or promised hang/result. Native Compute Sanitizer resource stays optional. |
| Fusion: “Select a launched thread to follow its input, temporary path and output.” | The model puts selectable lanes and request totals before the actual intermediate relationship. | One thread’s affine value 2 follows two fixed paths; both use the same final max. Table shows source reads/writes 24/16 vs 16/8 for eight valid elements. The actual host launch flag is edited, not a UI switch. Optional 13-element partial block compares 39/26 vs 26/13, three inactive threads. One launch in both branches; host allocation/transfers remain in both, counts exclude them. Actual memory traffic and two-launch native fusion capstone are separate. |

## First-use reasoning and retained functions

- Define gather as indirect addressing, not execution ordering. Explain
  every required index before accessing the input; the bounds guard protects
  index/output positions, not arbitrary index contents. A static lookup flow
  answers the dependency question; the sector comparison is a separate
  specialist exercise with assumed alignment and repeated reads.
- Define a stencil and halo before the tile. Show that a shared tile is
  private to a block, that global neighbors supply each halo, and that
  padded lanes contribute zeros and still reach barriers. The direct branch
  is selected by one launch-wide scalar. Explicit safe wrong-halo diagnostic
  distinguishes incorrect value production from unsafe synchronization.
- Define representability and rounding before the two-addition comparison.
  Highlight exact midpoint vs stored values; two operations round twice,
  not just the final sum. Both groupings have exact mathematical sum one,
  but the rounded first operation can lose one. The smaller case is a
  distinct comparison, not an extra mandatory exercise.
- Define the next-slot wrap and separate producer write, common barrier,
  and guarded output; show selected slot 3 feeding output 6. Preserve
  barrier safety and non-exited-thread caveat rather than predicting faulty
  outcomes. The optional experiment is safe and does not run invalid code.
- Define affine value and final clipping, one-launch paths and source-level
  reads/writes; diagram shows actual intermediate and removed accesses
  instead of a stateful lane selection. Partial-block counts illustrate
  why valid elements, not launched threads, determine source requests.

No interactive visualization or silent mutation. Required tasks use direct
Python edits; model diagrams remain unchanged when a learner changes source.
Exact current successful program interpretation appears beside the Console
and withdraws on edits. The actual editor remains available for arbitrary
Python, all original cases are recoverable through Editor tools, and exact
saved-source notebook export includes the appropriate worked starter when
the current program differs. Saved predictions are case-specific. References,
recordings and specialist native resources are preserved. The new default
stencil and gather cases retain old saved case states with an explicit notice.

## Tests and visual evidence

`tests/design-review.test.mjs` checks five lessons and five investigations
across 320×568, 390×844, 820×1180, 1440×900 and 844×390, both themes
(100 combinations): no required model controls, no horizontal overflow,
diagram arithmetic, adjacent source pairs, local workbench and correct
return/completion routes. Baseline captures at `/tmp/design-before/`.
First layout sweep found an overflowing 320px fusion table heading; shortened
it and required normal wrapping. Also aligned stencil tile rows, corrected
the synchronization case heading/row labels, and consolidated retained
reading examples before final screenshot sweep `/tmp/design-delivery/`.

All ten real starter/edited-program journeys passed. Observed gather output
1 108→103; direct gather returns 100–107; shared/direct stencil arrays equal,
wrong halo out[8] 27→19 then restored, partial out[12]=25; precision [0,1]→[1,1],
smaller inputs unchanged; synchronization out[6] −1→−9, full case unchanged;
temporary/local outputs equal for 8 and 13 elements. No unsafe synchronization
variant was executed. All ten exact-source notebook exports pass nbformat
validation and Python compilation of exported/replay cells. Saved direct
stencil work/prediction recovered after visiting the shared worked example.
No native GPU execution or physical profiling claim; independent learner
effectiveness and full-course release regression remain pending acceptance.

Final delivery: the 100-combination layout test passed after the fusion
heading fix; actual run/export and saved-case regression tests also passed.
Inspected rendered phone, tablet and desktop diagrams in both themes and
full lesson endings/Run controls. Wording and diagram-only refinements did
not change the actual tested programs. Preview remains uncommitted.

## Canonical promotion

All ten accepted pages are now canonical. The two default cases changed by
ID, not by renumbering existing work. 28 of 29 targeted tests passed initially;
the old portrait-workbench assertion matched a retired single text node and
now checks the visible numbered task and local editor/Run. It passed on retry.
The legacy softmax case-answer and transactional undo tests also passed after
moving preparation-specific coverage to its supported grid-stride diagnostic
and using explicit case selection for the simplified lessons. Independent
numerical oracles, held-out CUDA runs, exact exports and offline recovery
remain checked. Full release CI remains pending.
