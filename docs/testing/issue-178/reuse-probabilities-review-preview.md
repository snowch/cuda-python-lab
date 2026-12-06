# Reusing data and computing probabilities (Lessons 11–13) — preview

Baseline: Chapter 3 merged in PR #185, commit `caaa076`. This candidate is
local on `codex/reuse-probabilities-review-preview`, using
`?review=reuse#lesson/...`. Published main routes remain unchanged until
acceptance. Apply the canonical shared design guide and CUDA repository gates;
no separate frontend/instructional-design skill was available, so both
reviews were performed directly on the built pages.

## Continuous learner-path review and preservation map

Prerequisites from preceding chapters: Python arrays and loops, global and
local thread coordinates, device memory, coalescing/warp grouping, shared
storage, block barriers, reduction and grid stride. The three lessons should
teach a tile hand-off, reuse and a numerically stable normalization—not how to
configure another demonstration application.

The original built routes were examined at 390 and 820 CSS px. Original DOM
counts (button elements not individually hidden, selects and details, including
those behind parent disclosures) were tiled transpose 288/3/15, matmul 98/3/12,
softmax 86/3/13. Counts are descriptive, not a measure of unique learning
value. Required demonstrations depended on starter selection, hidden/revealed
models and multiple independent selectors before reaching Python.

| Lesson and actual original passage | Learner burden | Fixed relationship, source and retained capability |
|---|---|---|
| Tiled transpose — “For Warp 0 of Block (0, 0), predict how adding one padding word per row changes … Reveal and explore the first warp.” | The page asks for bank behavior before the learner has seen why a different thread must read the shared value. Whole matrices, selection controls, a separate 32-wide model and pitch controls mix address analysis with the core transpose. | First show the top-left actual 3 × 3 subset of the 8 × 8 input, shared tile and output. Highlight value 17 at input[2,0], tile[2,0] and out[0,2]. Show thread (0,2) loading and thread (2,0) writing after a barrier, and the corresponding load/store code. Directly run and print the highlighted value. Move bank analysis to a separate fixed comparison: first eight lanes read bank IDs 0,8,16,24,0,8,16,24 versus 0,9,18,27,4,13,22,31. The maximum distinct words in the busiest bank **over all 32 lanes is 2 in both 8-wide layouts**; do not infer speedup. Preserve the separate 32-wide illustration (32→1 words in busiest bank); run the incomplete 11 × 13 input and check coordinate [12,10] before/after changing PADDING. Appendix A still carries native direct/unpadded/padded profiling. |
| Matmul — “Select output cell (4, 6), follow its two passes” and “select a shared A slot and identify all threads in its local row that reuse it.” | The learner must reconstruct a predetermined row-column product and two passes from full grids/actions. Input matrices and model controls obscure the shared read relationship. | Actual row 0 of A and column 0 of B, aligned four-product rows per pass; contributions −1.5 and +5.5, result 4. Show two zero-filled second-pass positions. Separate simple fan-out visual: one staged A slot feeds four outputs; one staged B slot feeds four output rows. Code snippets show staging, guarded zeros, both barriers and private accumulation. Run and print the GPU scalar alongside NumPy dot. Square fixture optional comparison edits one A value and checks the whole changed output row. Other indices can be inspected directly in Python; no separate output-cell selector or automatic code edits. Native timing remains elsewhere. |
| Softmax — “Select Lane 0 in the trace. Follow columns 0 and 32 through the maximum and sum reductions” and “Keep that row-sum print. Replace both calls … Add print(np.isfinite(result).all()) …” | Multiple model phases, lane selection, starter changes and three separate experiments crowd a single lesson about stability. | Fixed row 0 scores [1000,999,1000,997,−1000] → shift by max → exponentials → divide by sum ≈2.4177. Label rounded probabilities and the underflowed tiny value. Explain the mathematical equivalence, two shared reductions and common denominator with adjacent actual code. Run and print row sums. Wider-row investigation shows lanes 0,1,4 and 5 visiting columns at stride 32, then compares the stable and unshifted formula with actual finiteness print and restores it. Original common-shift test remains possible directly in Python and is given as a distinct optional notebook comparison. Native torch comparison and timing remain in Appendix A. |

## First use and diagram decisions

- **Tile**: define a matrix region, explicitly distinguish (x,y) from
  [row,column], and show full matrix hand-off rather than source as substitute
  for the relationship. The shared barrier coordinates readers and writers;
  padding and shared-memory banks are not necessary to follow the first
  transpose. The optional bank diagram defines aligned 32-bank arithmetic,
  row stride, and the difference between group/whole-warp counts; no claim
  about measured conflict counts. The 32-wide illustration is explicitly not
  the 8-wide runnable kernel.
- **Matrix multiplication**: define dot product and inner dimension before
  pass indices; the worked pair of aligned product rows replaces stepper and
  per-cell selection. Zero padding, one thread's running total, and read/write
  barriers correspond to actual source. A compact shared-value fan-out shows
  the reuse mechanism without teaching an extra model legend.
- **Softmax**: introduce scores, probabilities, exp and overflow before
  normalization; five values show the max shift directly. Max and sum
  reductions are applications of the earlier halving pattern. Explain
  negative infinity and zero for lanes with no input and preserve the
  max-before-scratch-reuse barrier. Wide rows apply earlier grid-stride
  reasoning. Row sums approximate one, not exact real arithmetic.

Every new visual is fixed, visibly separate from the editor, with no required
selection, stepping, reveal, or mutation. Core activities are two explicit
Python steps with prediction and Run next to actual Console; notes/recovery
and alternate authored fixtures stay accessible without prime-page menus.
The optional investigations also use fixed examples rather than exposing
retired dashboards. Actual successful exact-source feedback is withdrawn
on edit; custom Python remains runnable. Reference links, recordings and
native investigations are preserved as secondary resources; case-specific
work is never silently reset.

## Verification

`tests/reuse-review.test.mjs` checks six routes over five viewport sizes
(320×568,390×844,820×1180,1440×900,844×390) and both themes, 60 combinations.
Checks static arithmetic/arrow bounds, actual no-overflow and source
adjacency, no model controls, local workbench, completion/return route,
and previous alternate-case recovery. The first pass and final candidate
screenshots are captured for visual inspection, including full phone and
tablet pages and actual Console results. Original captures in
`/tmp/reuse-before/`; candidate in `/tmp/reuse-delivery/`.

Functional runner tested all six starters and proposed edits against
independent fixture references. Observations: transpose coordinate 17,
edge coordinate 143 unchanged by removing padding; rectangular matmul
GPU and CPU scalar both 4, square edit changes only row 0 by B row 0;
stable softmax row sums [1.0000001,1.0000001], wider case finiteness
True→False→True through unshift/change-back. Exact open-source notebook
and replay export tested; diagrams remain unchanged by edits. No physical
GPU performance claim or independent learner efficacy claim.

Final delivery: all three candidate tests passed on Chromium 159 (60 route
and layout combinations, every proposed actual run, exact notebook exports,
saved alternate case). Visually inspected phone/tablet/desktop screenshots
in both themes and actual ending/Run layouts. Six exported notebooks pass
nbformat validation and Python compilation of exported and replay cells.
Preview is uncommitted pending learner acceptance.

## Canonical promotion
Learner accepted all six pages. Normal routes now use the reviewed pages without a preview query. Retired dashboard interaction tests are replaced by canonical chapter checks, while model oracles and actual held-out array, export, restoration and offline journeys remain.

Canonical regression: 21 of 22 targeted checks passed initially, including the
new chapter, batch held-out experiments, offline restore and all fixture
exports. The old whole-work backup test still used the retired guided task
and backup control. It now switches cases through Editor tools and exports
learner work there; the complete independent/shared-program recovery test
passed on retry. Full release CI is the remaining release check.
