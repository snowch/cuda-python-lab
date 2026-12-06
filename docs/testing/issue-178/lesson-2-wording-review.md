# Lesson 2 — clear wording and uncluttered UI review

Reviewed 6 December 2026 after [PR #180](https://github.com/snowch/cuda-python-lab/pull/180)
merged. Application source: `87be115ee626a38807b7f311d7104d217f546908`,
tree `9fc1a517739fdd534d32df17e471d51c8d66f4f3` (same tree as local
`a0b646e`). This is a review, not an implementation or a claim that the
whole course has been re-audited. Apply the
[canonical criteria](../../course-design-guide.md#headings-and-clear-wording).

**Learning objective:** one thread uses its unique global index to write one
array element; blocks organise threads; extra threads skip invalid indices
and too few threads leave an element unwritten. A learner is assumed to know
Python functions, loops and array indices. Lesson 1 teaches one thread and
one value; Lesson 3 expands the same global index into a grid-stride loop.

Reviewed the course outline, Lesson 1 ending, Lesson 2 visible route at 390
and 820 CSS px in both themes, selected array columns and threads, actual
starter and changed-launch runs, optional comparison/count diagnostic controls,
feedback and a downloaded notebook. Read relevant source and optional tools.
No native GPU run, actual-device touch or uncoached learner study was performed.

## Main path findings (proposed, not yet implemented)

| ID / priority | Current wording or UI | Learner consequence | Suggested correction |
| --- | --- | --- | --- |
| L2-W01 / P2 | “Give each addition a thread”; “Three-element program · source-level model” | Repeated title, no bridge from Lesson 1, unexplained model label. | “From one thread to three additions”; remove the opaque label, keeping an explicit calculated-versus-observed distinction at the arithmetic. |
| L2-W02 / P2 | “Think of the arrays as three rows, lined up by index”; “The output values here are the initial values, before the kernel runs.” | Unnecessary mental reconstruction and indirect wording. | “Each column contains the values for one addition.” For the starter: “The output array starts with three zeros.” Dynamically describe changed initial values rather than claim zero for every case. |
| L2-W03 / P1 | “The first launch number counts blocks; the second counts threads per block”; “Its global index is unique; local numbers restart at zero in each block.” | Which numbers? Local/global labels appear before definition. | “In `kernel[2, 2]`, the first number specifies blocks and the second specifies threads per block.” Explain the number within each block versus a unique number across all blocks before the diagram's labels. |
| L2-W04 / P1 | “`cuda.grid(1)` gives each thread a unique index in the one-dimensional grid”; expanded formula; “In the starter, block 1, thread 0 gives 1 × 2 + 0 = 2.” | Meaning of 1 unspecified; three new APIs unexplained; local/global thread 0 ambiguous. | Explain 1 means one-dimensional indexing. Define `cuda.blockIdx.x` (block number), `cuda.blockDim.x` (threads per block), `cuda.threadIdx.x` (thread number in the block) before requiring their formula, or make the expansion optional. “Block 1, local thread 0, has global index 2.” |
| L2-W05 / P2 | “4 launched · 3 in bounds · 1 skip the store · 3 elements covered · 0 uncovered”; “The highlighted source line explains the thread or array position selected above.” | Duplicated statistics, unfamiliar store/coverage terms, highlighted code can be off-screen. | For this launch: “4 threads launched. 3 write an element. 1 skips.” Retain uncovered positions when they matter. Explain what the highlighted line executes/skips and bring relevant feedback close to the selection. |
| L2-W06 / P1 | “Predict and run the correct launch. Then prepare the missing write, compare the output, and restore the correct launch.” Buttons “Prepare correct launch” and “Prepare missing write.” | Which controls, when Run, which output, rerun? Labels partially reveal the result before prediction. | Label the options **2 blocks × 2 threads** and **1 block × 2 threads**. Give exact three-step instructions below. State what the page prepares automatically; retain undo and scope warnings. |
| L2-W07 / P1 | At 390px the launch controls start at page y≈3784; Run starts at y≈4854 (difference ≈1070 CSS px). | Repeated experiments require backtracking across the editor. No horizontal overflow does not establish local learner flow. | Put launch choice, prediction, Run and Console together after the complete editable source, with the relevant code/action clearly identified. Retain full Python and local source/evidence links. |
| L2-W08 / P2 | “Notes stay with this experiment and may include earlier runs.” | The same saved note persists across launch changes, not one note per launch. | State that predictions stay with Lesson 2 when the launch changes; label notes by launch if needed. |
| L2-W09 / P2 | Console prints output, expected array, repeated actual array, source coverage, and further per-element observation; “CPU-style calculation”; on selection of skipped thread, feedback also describes out[2]. | Redundant evidence and unclear provenance distract from the missing write. | Show actual output and expected sums calculated from inputs, then a short reason naming the differing index. Keep source-model/observed distinctions and stale-result warnings. Consolidate duplicate statements and avoid unrelated per-element feedback. |
| L2-W10 / P2 | Two possible SM placements shown even for one-block launches. | Physical schematic is valuable for multiple blocks; one block on SM A versus B adds little. | Explicitly explain logical work versus physical execution and invariant index; keep two instructive placements for two blocks and a single illustrative placement when one suffices. Do not imply measured placement, timing or occupancy. |

## Recommended main experiment wording

1. **Launch four threads.** The starter program is already prepared. Predict
   the three output values, select **Run**, and inspect `out` in the Console.
2. **Launch two threads.** Select **1 block × 2 threads**. Predict which array
   element will remain unchanged. Select **Run** and compare `out[2]` with
   the first result.
3. **Restore four threads.** Select **2 blocks × 2 threads**. Run again and
   check that all three additions are completed.

“Selecting a launch updates the Python code and diagrams. Select Run to execute
the changed program.” Make clear when a preparation replaces custom code.
Do not remove the complete editable program or genuine simulator execution.
For the short launch the result explanation should say that no launched
thread has index 2, rather than merely stating a comparison failed.

## Optional material and notebook

| ID | Finding | Suggested correction |
| --- | --- | --- |
| L2-O01 | Thread coordinates and debugger details have nested disclosures, repeated provenance statements and unfamiliar vocabulary. | Keep optional, consolidate nested layers and explain professional terminology at its first useful appearance. |
| L2-O02 | “Compare 2 × 2 and 1 × 4”; request to open launch observations, but no precise comparison question. | Keep inputs fixed; predict and compare printed `out`, then compare observed grid/block dimensions for the two four-thread launches. Ask whether grouping changes sums. |
| L2-O03 | “Can zero hide a missing write?” instructions don't name the exact Last input pair, Initial output per element options and Apply action each time. | Choose 1 × 2, choose Opposite values (sum zero), initial 0, Apply edits to Python, Run; then choose −1 (sentinel), Apply and Run; then restore 2 × 2 while keeping the cancel pair and sentinel, Apply and Run. Compare `out[2]` after each run. Separate expected arithmetic from evidence a write occurred. |
| L2-O04 | “Try a new faulty launch” assumes starter inputs and launch even after optional edits. | Tell the learner to restore the supplied starter first, edit the actual `main()` launch from `kernel[2, 2]` to `kernel[1, 1]`, predict, run, compare, repair and rerun. |
| L2-O05 | Execution timeline and PTX are secondary to thread ownership; Further GPU investigation refers to a note “below the inspector.” | Retain optional tooling and accurate provenance; clarify PTX if named, and name the exact disclosure for native tools; do not require navigation to later lessons. |
| L2-O06 | Downloaded notebook retains “Explain the authored examples” and repeats the old text. | Apply the same wording and reinforcement review to the notebook while retaining its self-contained setup, precise editable cells, source identity and checker distinctions. |

## Evidence from actual browser runs

| Configuration | Actual Console `out` |
| --- | --- |
| Starter 2 × 2 | [11.0, 22.0, 33.0] |
| 1 × 2 | [11.0, 22.0, 0.0] |
| Restore 2 × 2 | [11.0, 22.0, 33.0] |
| Regroup 1 × 4 | [11.0, 22.0, 33.0] |
| Cancel pair (3 + −3), initial 0, 1 × 2 | [11.0, 22.0, 0.0] |
| Same inputs, initial −1, 1 × 2 | [11.0, 22.0, −1.0] |
| Same inputs and marker, restore 2 × 2 | [11.0, 22.0, 0.0] |

All listed runs reported “Ran in GPGPU-Sim.” The initial run automatically
started the runner and displayed its first-use dialog; **Back to lesson**
dismissed it while the run continued. The previous-result notice correctly
appeared after changing the launch before rerunning. Selecting thread 3
showed no fourth array element; selecting index 2 in the short launch showed
no launched thread and the unchanged initial value. Launch observations
reported grid (1, 1, 1), block (4, 1, 1) for the regrouped comparison. The
optional zero experiment accurately showed a matching printed sum despite a
missing write. The notebook was downloaded, not executed on physical hardware.

The [existing pilot report](README.md) preserves the earlier geometry and
responsive verification. The [revised ending](screens/lesson2-ending-390-light.jpg)
is already correct and should remain concise. The fresh comparison layout is
captured in [launch controls](screens/lesson2-wording-390-controls.jpg) and
[prediction/Console](screens/lesson2-wording-390-console.jpg). The redesign
proposed here is not yet tested; verify current source, direct touch/keyboard
selection and scroll stability, all listed runs, optional diagnosis, notebook
exports, saved work and 320/390/820/1440px in both themes when implementing.

## Follow-up: simplification and preservation map

The [simplification audit](../../course-design-guide.md#simplification-audit)
asks more than whether a sentence is clear or a control could be moved.
Investigate a simpler whole-page design that preserves the learning and useful
capabilities. In the learner's quoted excerpt the important material competes
with repeated descriptions, multiple preparation paths, technical statistics
and repeated recovery affordances.

The core outcomes are: (1) understand that blocks group threads in a launch;
(2) use a global thread index to assign an element and skip invalid indices;
(3) predict and compare complete versus missing output. Distinguish logical
work from physical placement (the architecture explanation explicitly requested
for Lesson 2). The optional investigations genuinely teach different things:
grouping invariance, zero hiding a missing write, another faulty launch and
professional debugging/tooling techniques. Preserve these without requiring
them on the beginner path.

| Existing content or capability | Disposition / simpler alternative | What remains, where and why |
| --- | --- | --- |
| Skip to main content, header, breadcrumbs, chapter navigation | Keep functional chrome; do not count a keyboard-only skip link or breadcrumb as redundant lesson prose. | Accessible navigation, runner/offline/theme status and lesson location remain. |
| Title, subtitle, “Give each addition a thread”, “Three-element program · source-level model”, “One addition per array position” | Combine. One action-oriented worked-example heading and one sentence connecting Lesson 1 to three additions. No standalone model label. | Learning objective, context and model provenance directly where the calculated result is shown. |
| Three input/output columns and selected addition | Keep, shorten prose. Combine work and index explanation in one selected-thread result. | Values a, b and initial out, direct column selection, readable calculated arithmetic such as 2 + 20 = 22. |
| CPU launch, logical grid, local/global thread labels, selected thread and guard | Keep one integrated logical explanation. Link selected thread to array column and source line in the same visual; explain labels once before use. | Launch brackets, blocks, threads, unique global index, valid/skip or missing position. No separate duplicated selected-thread paragraphs. |
| “4 launched · 3 in bounds · 1 skip the store · 3 elements covered · 0 uncovered” | Shorten to the counts relevant to the current question: 4 launched, 3 write, 1 skips; or 2 launched, 1 element unwritten. | All coverage reasoning remains in the map; exact launch statistics optional if needed, no misleading actual-trace claim. |
| Expanded coordinate equation and separate What/Why code feedback | Main path teaches `cuda.grid(1)`, array length and `i < n`. Keep one short source excerpt/selected condition next to the calculated work. Defer expanded API equation unless the lesson needs it now. | Full editable program below; optional exact formula, coordinate definitions, debugger fields and source-vs-run distinctions. |
| Physical GPU alternatives | Preserve the meaningful hardware picture the learner requested. One compact comparison with a single explanation of logical versus physical; when a one-block example only changes an arbitrary SM label, show one placement. | Assignments are illustrative, SM capacity may permit multiple blocks, execution need not be simultaneous, global index does not depend on placement. Two distinct alternatives available where they teach this. |
| Required launch buttons and optional duplicate launch configuration choices | Investigate **one launch selector** beside prediction/Run. Use 2 blocks × 2 and 1 block × 2 as the beginner comparison; expose 1 × 4 for same-total grouping only when exploring it. State exactly what selecting/preparing does. | All supported launches, source changes, current selected launch, no automatic execution, precise prediction and compare. A two-step preview/apply is warranted when edits are custom or destructive, not repeated just because another menu exists. Preserve safeguards for dirty/saved work. |
| Optional zero/marker experiment and other faulty launch | One clearly named optional investigation per distinct question. Make inputs/initialisation editable in a relevant advanced disclosure; use the same launch selection and Run rather than a parallel workflow. | Original input-pair cancellation, marker 0/−1, full/missing launch, manual 1 × 1 fault and repair still possible; concrete named actions and evidence. |
| Undo preparation / Review undo preparation / Undo preparation | Consolidate into one obvious recovery entry, with inline or accessible confirmation/review when needed. Do not bypass scope or conflicts. | Same previous source, review of affected program, confirmation, transactional undo/recovery and preservation of learner edits; not three competing labels. |
| Python source, editor tools, notebook, prediction | Keep complete editable source. Put chosen launch and question below it, next to the existing prediction and Run; use one note label that explains persistence. | Code editing, syntax, reveal/restore/export, full notebook/native path and learner-owned prediction. |
| Console output, expected/actual arrays, coverage, selected observations | Actual Console output once; expected sums once, concise missing-index reason beside result. More detailed evidence only where useful, not repeat every value. | Actual GPGPU-Sim result, independent arithmetic reference, correct-vs-error/stale distinctions, missing write diagnosis, optional launch observations, PTX and execution timeline. |
| Key takeaway, References, Further GPU investigation, completion/footer | Existing revised ending is largely appropriate. Simplify resource cross-references; keep optional tools closed and next lesson clear. | Concise retained learning, relevant further reading/native investigation, explicit completion and prerequisite-ordered next lesson. |

### Candidate primary reading path

1. One worked example: **Three additions with four threads.** Show arrays,
   CPU launch/grid and selected index/guard together. One calculated
   arithmetic line answers "which element does this thread write?"
2. One compact physical placement explanation to establish what the GPU
   hardware does (not a second duplicate logical map).
3. Full editable Python. **Try two launches:** 2 blocks × 2, then 1 block × 2.
   The selected launch updates the prepared source and map. Predict, Run,
   compare `out[2]`; restore four threads and rerun. Keep the control,
   prediction, Console and short comparison local.
4. One short takeaway, optional questions/tools with distinct purposes,
   completion and next lesson.

This is a proposed simplification, not an implemented layout or measured
improvement. The earlier 390px measurement placed launch controls about
1070 CSS pixels above Run. An additional live fresh/prepared check confirmed
that after preparing 1 × 2 the page exposes “Undo preparation” and “Review
undo preparation” simultaneously; activating the former opens the latter,
which contains “Undo restores the earlier program” and another “Undo
preparation” button. Review and confirmation have genuine protective value;
the duplicate entry points do not. The earlier audit and actual simulator
outputs cover the remainder of the page; no new execution or undo test is
claimed for this follow-up.

When implementing, compare visible headings/controls, distinct entry points,
mandatory selections, prediction-to-Run/result and repeated launch-to-Run
scroll distances before and after. Verify actual arrays, alternative groupings,
zero marker and faulty launch, current output identity, editable source and
notebook, undo and concurrent/dirty work recovery, keyboard/touch and all
responsive states. Preserve the useful capabilities in the table. Do not
claim educational effectiveness from fewer labels alone.
