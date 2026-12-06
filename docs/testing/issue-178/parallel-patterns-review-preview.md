# Parallel patterns: review preview (issue #178)

Baseline: `fc49d37` (Chapter 2 accepted and merged). Candidate is local on
`codex/parallel-patterns-review-preview`, selected by `?review=parallel`.
Normal published routes are unchanged until acceptance. Review follows the
shared course guide and CUDA-specific implementation contracts; relevant
concepts, rendered layouts and real outputs were reviewed directly (no
dedicated frontend/instructional-design skill was available in this runtime).

## Review the learner journey

Prerequisites: Python arrays/functions/loops, CPU/device copies, block/thread
coordinates, bounds checks and warp execution from Chapters 1–2. Introduce
block-local communication before the algorithms that rely on it. Neither
reading a diagram nor using a simulator establishes physical timing.

The existing pages were opened without the preview query at phone and tablet
widths. The visible main path starts with a starter select, case bookkeeping,
a model and then a separate task. These are concrete findings, not just a
source audit:

| Lesson | Original learner tax and why it matters | Replacement and retained teaching |
|---|---|---|
| Reduction | “Choose 16 values … In the trace, select Block 0 and Lane 1 at distance 4.” A ten-step trace, block selector, lane slots and an evolving partials view make the learner reconstruct the author's predetermined arithmetic. “What happens?” and “Why?” repeat explanation in dependent states. | The fixed eight-thread example shows initial scratch slots and all three rounds: 1+5→6, 2+6→8, 3+7→10, 4+8→12; 6+10→16, 8+12→20; 16+20→36. No selection. Define shared memory and barrier first; show the exact guarded load, common barrier, halving loop and block partial assignment next to explanations. Run 16 inputs; add Python's sum of the partials. Separate incomplete-block investigation shows 17,18,19 plus five zeros and why all eight threads must reach a barrier. Original 19/39-element fixtures, saved case work and native/recorded materials remain available; no unsafe divergent-barrier experiment. |
| Histogram | “Choose Plain increment, read and add in both threads before either writes, then write both local copies.” A second scheduler UI, starter selector, clickable token tiles, reveal and reset controls teach the interface and conceal the exact two-thread comparison. The old path mixes race diagnosis with the core histogram task. | Fixed routes show threads 0 and 4 sharing counter 0, 1 and 5 sharing counter 1, etc. An exact counter update is shown beside its atomic explanation. Two possible sequences give 2 with atomic increments or 1 with overlapping plain increments; label them illustrative, not observed scheduling. Run balanced, directly fill tokens with 2, rerun and compare counters. The optional investigation shows first four threads targeting a single counter, and the actual plain-increment experiment, repeated runs and atomic restoration. Notebook's native version explicitly keeps atomic operations, compares equal-sized inputs, and does not ask a native learner to use the browser. |
| Scan | “Select a lane, or use the arrow keys within the grid.” A fifteen-step trace, private previous values, reset and input/destination tile selections require a mental model of the apparatus before teaching the dependency. The same input/total/destination relationship is duplicated. | One aligned table: 7 flags + padded slot, scratch values after distances 1, 2, 4, and destinations for the kept flags. Describe one lane's read dependencies in the corresponding rows. The actual read/wait/write/wait source is adjacent to explanation; two barriers have distinct purposes. Run and print actual positions using the Boolean mask. The weighted 13-element scan is a separate fixed comparison; increasing the first quantity changes every prefix. One-block scope and not moving data are explicit. The original weighted fixture and native resources are preserved. |

## First-use and diagram questions

- **Reduction**: what does one block sum, and why must it wait between
  additions? Show the old input slots/pair operands and new sums, with local
  lane names. Define shared storage, scratch, barrier and power-of-two limit;
  distinguish logical arithmetic from an instruction trace. The diagram
  replaces the original state navigation and repeated explanations. CPU adds
  returned partials; later GPU passes are mentioned only as a possibility.
- **Histogram**: why do several threads need one indivisible update? Show
  input values routing to counter addresses and two hypothetical overlapping
  updates, including a shared destination for four equal tokens. Define
  token/category, global counter and atomic add before asking for a count.
  Source-level read/add/write ordering is not a simulator schedule or GPU
  performance measurement. Move plain race diagnosis to the investigation and
  native timing to its specialist resource.
- **Scan**: how do the old scratch values become running totals and then
  output positions? Show exact rows of shared slots, one lane's operands,
  and aligned destinations; define inclusive/exclusive scan, flags, zero-based
  positions and padding. The code then distinguishes a saved local value and
  two barriers. The Boolean mask in Python selects kept positions, not a
  scatter operation. No unrelated scatter or performance exercise.

Every required question and edit is explicit. Code excerpts are tied to the
fixed authored source, not a changing editor state; actual run interpretation
only appears for exact successful current source. Custom code remains runnable
and its output remains visible without misleading authored-reference feedback.
The normal page has two steps, no model controls or required starter choices,
one editable program, prediction and Run beside the Console, and one key
takeaway. Specialist native labs, reference links, recordings and the original
additional fixtures remain accessible in optional investigations. Editor tools
offers saved alternate cases explicitly; the fixed-example notice prevents
silent replacement, including all three reduction cases. No visualisation
mutates the editor, output or saved work. No new interactive visual exceptions.

## Verification

The review's first pass used the built current pages without the query
(390/820 CSS px captures, actual rendered task copy). DOM counts of unhidden
button elements/selects/disclosures, including controls concealed by parent
disclosures: reduction 25/3/14, histogram 56/3/14, scan 31/3/13. Those counts
are descriptive only; the criterion is unnecessary actions and mental-model
cost, not total UI element count.

Candidate regression: `tests/parallel-patterns-review.test.mjs` checks all
six pages at 320×568, 390×844, 820×1180, 1440×900 and 844×390, both themes,
(60 combinations); actual static diagram arithmetic, relationship labels,
no internal interaction controls, bounded routes/arrows, no horizontal
overflow, adjacent source pairs, prediction and Run sharing the workbench,
completion/return routes, and alternative-case recovery. Screenshots are
captured of actual pages, worked diagrams and results.

Real functional runner tests use all six exact starters and the two-step
edits, compare actual output with independent fixture arithmetic, test
histogram repeated plain increments and atomic restoration, ensure diagrams
don't change on edit and stale interpretation withdraws, verify exact-source
notebook exports, and recover the previous 39-element reduction draft and
prediction. Observations: reduction [36,100] and CPU sum 136; partial block
54→35; histogram [8,8,8,8]→[0,0,32,0], one observed plain run [0,0,2,0]
(not guaranteed); scan [1,1,2,3,3,3,4] and [0 1 2 3], weighted final 26→27.
No native GPU execution/timing or independent learner effectiveness claim.

Review captures are local under `/tmp/parallel-before/`,
`/tmp/parallel-delivery/`. The layout sweep complements actual screenshot
inspection at phone/tablet/desktop; the shared global header wraps at very
narrow widths as before, not part of the chapter-specific change. Full
course regression and promotion to canonical routes are required at acceptance.

Delivery check: three preview regression tests passed (all 60 layout
combinations, all six run/export journeys and saved-case recovery) on
Chromium 159. The six exported native notebook files also pass nbformat
validation and Python source compilation for their exported and replay cells.
Actual screenshots were inspected in both themes at phone, tablet and
desktop widths after consolidating the scan diagram and moving the reduction
diagram ahead of source excerpts. Not yet committed or merged.

## Canonical promotion

The learner accepted all six pages. Normal lesson and investigation routes now
use the revised examples without a preview query. The old dashboard interaction
assertions are superseded by the fixed diagram geometry and direct-run tests;
the independent model tests remain and batch-two still checks actual arrays,
safe held-out diagnostics, restore, offline execution and exact exports.

Canonical checks: 22 targeted tests passed, including every authored notebook
export, all six new routes, actual batch-two held-out/diagnostic/restore and
offline runs, unchanged tiled-transpose journeys and independent model
oracles. Full release CI remains the final check.
