# Local chapter refinement — preview for learner feedback

This working-tree preview follows the [chapter review](chapter-1-content-review.md)
and the [Lesson 2 preservation map](lesson-2-wording-review.md#follow-up-simplification-and-preservation-map).
The accepted design-guide PR #181 is merged; these application changes are
intentionally not committed or merged pending learner feedback.

| Area | Simplification and preserved capability |
| --- | --- |
| Lesson 1 | Explicitly fixed worked example, eight compile/load/launch/copy stages retained, editable source and adjacent prediction. Current result explanation next to Console; no separate duplicate answer cards, quiz, or starting-point selector. Three visible exercise steps with the explanation check built into step 3; editor restore/undo, native notebook, and optional direct compiler link at lesson end. |
| Lesson 2 | Integrated selected arithmetic/index/condition, simpler grid counts, defined local/global coordinates and optional expanded formula, one physical placement when one block. One set of launch buttons (including same-total regrouping), retained optional pair/marker preview/apply, explicit replacement and single undo review. Actual output shown once, expected sums and missing-index explanation; selected-result and real launch/timeline/compiled-code details remain available. |
| Lesson 3 | Named starting index, stride and stop, planned path vs current visits, concise counts. Local multiplication and separate atomic-counter choices, retained advanced fixtures/guided tasks and recovery. No duplicated hardware locator. Native print targets global thread 3 rather than non-existent local thread 3; use existing paper question as a check after the takeaway. |
| Compiler and notebooks | Clarify different kernels/environments, compare actual compile/load/reuse, one print after two launches, per-task predictions match source; retain native prerequisite and checker boundaries. |

Verified fresh real browser outputs: L1 [42.0], [73.0], [73.0]/[0.0]; L2
[11,22,33], [11,22,0], cancel-pair/marker [11,22,-1], repair and undo preserving
the marker; L3 [2,4,6,8,10,12,14,16,18], overlapping count
[1,1,2,2,2,2,2,2,2] and repaired nine ones; compiler [42.0] with actual
observations. The nine native notebook CPU validation tests also passed.
Physical GPU execution and independent learner evaluation remain unverified.
Full regression verification and final implementation evidence are required
before publication.

## Follow-up: navigation and layout feedback

- Scope bold block formatting to the step heading, not inline emphasis.
- Remove the repeated starting-point menu; the three visible instructions
  and editable Python supply the same task sequence. Preserve prior saved
  preparation undo and the editor’s restore/undo.
- Remove the separate static answer comparison and duplicate quiz. Explain
  the actual two printed arrays in Console. Initially kept the start-at-5
  exercise as a single sentence; following learner feedback, removed that
  extra exercise from the webpage and notebook. The third step explicitly
  asks learners to explain the differing arrays. Existing saved edits using
  a nonzero starting array remain supported.
- Use a proper resource link row for the compiler lab, rather than a
  disclosure containing one link. Native GPU investigation now compares
  the actual completed program on native hardware instead of repeating
  the browser’s optional experiment.

Captured the exercise, closed/open resources, and expanded editor tools at
320, 390, 820, and 1440 CSS pixels in both themes. Inline strong text remains
inline, resource labels have adequate width, and there is no horizontal
page overflow in any checked state. Inspected the originally reported
exercise and resource layouts in rendered phone and tablet screenshots.
The automated foundations test now also checks these disclosure states.

## Shared-guide re-review · specialist information and navigation

Canonical generic guide: [course-and-lab-shared at c753810](https://github.com/snowch/course-and-lab-shared/blob/c7538107949bbf71dffbc04e9db96e6c3f7a25a9/docs/course-design-guide.md).
The local working tree is a preview, not a release. Reused Chapter 1 and
Lesson 2 historical findings; reviewed the current built course and the next
memory-transfer lesson. Applicable design/instructional principles were
reviewed directly (no separate frontend/instructional-design skill installed).

| Original UI / learner cost | Disposition and retained teaching/capability |
| --- | --- |
| Lesson 1 compiled PTX disclosure after the run | Relocated to the existing first-launch compiler lab, where PTX and browser/native compilation are defined and observed. Eight-stage worked example and editable host/device program stay. |
| Lesson 2 “Compare with expected sums”, initially multiple empty Run prompts, generated expected array, selected-result disclosure | One current-result sentence beside the real stdout, no duplicate panel before Run. Model covers logical ownership and only recognized/current successful results; mismatches name index, printed and expected values. |
| Lesson 2 “Launches observed by the functional runner”, execution timeline, native debugger vocabulary, launch statistics and compiled PTX | Separate optional vector debugging lab (#investigate/vector-add), discoverable in course outline and Appendix A; real launch records, traces/JSON export, PTX, coordinate fields, profiler caveats retained. Compilation and transfer-specific traces also remain in compiler and transfer lessons. |
| Lesson 2 third launch, nested input/sentinel selectors, and faulty-launch exercises | Two main-path launch choices (2 × 2 and 1 × 2), direct comparison and repair. Other grouping/missing-write investigations in vector debugging lab and native export; full custom code and old supported variants remain editable and modelled. |
| Lesson 3 three dropdowns, alternate cases, repeated guided tasks, separate counter/kernel and atomics, 35-element transcript and additional answers | Nine-element loop plus direct source edit from 2 × 2 to 2 × 1. Both runs agree; the stride changes from 4 to 2. Separate grid-stride investigation (#investigate/grid-stride) retains large/short cases, atomic counter, overlap, advanced controls, transcript and paper question. |
| Prior saved advanced programs/notes and recovery | Both investigation routes share the corresponding lesson's existing saved programs, cases, undo slots, results and notes; no automatic replacement on navigation. Core stride route can return to nine elements or restore multiplication deliberately. Editor restore/undo and save/recovery remain. |

Real browser journey verified: Lesson 1 prints 42 then 73 and the original
zero; Lesson 2 prints [11,22,33], then [11,22,0], then repaired [11,22,33].
Lesson 3 prints the same nine doubled values with four threads and two
threads; investigation counts [1,1,2,2,2,2,2,2,2] and nine ones, returns to
the original lesson, and restores multiplication. Vector diagnostic lab
retains notes and captures actual launch and timeline records after Run.
Captured core initial/expanded reference, GPU and editor-tool states and
verified no horizontal overflow at 320,390,820,1440 CSS px, both themes.
Visually inspected phone and tablet rendered tasks, diagrams and Console
results. Separate native hardware and independent learner testing remain
unverified. Full-suite verification is required before publication.

## Follow-up: removing automatic launch changes from Lesson 2

The learner can already read/edit Python; the two-button launch switcher
introduced a second editing interface and made it unclear whether other code
was replaced. The primary lesson now has a three-step numbered list before
the editable source: predict/run the 2 × 2 starter, change only
`kernel[2, 2]` to `kernel[1, 2]`, predict/run and explain the missing
element, then reverse that exact edit and rerun. No preparation control or
new preparation-undo slot is needed. Existing undo records and editor
recovery remain accessible. The source-derived model follows the current
recognized code; the real Console changes only after Run. The separate
diagnostic lab retains the earlier multi-case investigation controls.

## Follow-up: visible grid-stride paths for programmers

The main Lesson 3 diagram previously required a stepper, two selection
modes and a legend explaining outline, underline and counts to show a simple
Python loop. Replaced it with a read-only table of global thread IDs and
their complete paths (0 → 4 → 8, 1 → 5, 2 → 6, 3 → 7), one example of
the stop condition, and a coverage summary. When the learner changes only
the launch, the same map reflects the new paths. The existing interactive
visitor/ownership model remains in the separate grid-stride investigation
where overlapping paths genuinely need inspection. The main list of
manual edits is before the editor, as in Lessons 1 and 2. No automatic
program preparation is offered on the normal path; old saved work and
recovery remain accessible.

Verified the direct manual L2 edit and repair against real simulator output
([11,22,33], [11,22,0], [11,22,33]) and both L3 launches
([2,4,6,8,10,12,14,16,18]); the two-thread map enumerates 0,2,4,6,8 and
1,3,5,7. The focused foundations, workbench, grid-stride and lesson interaction
suite passed all 15 tests. Inspected the changed phone/tablet lists and maps in
both themes; checked 320,390,820,1440 CSS px for page overflow.

## Follow-up: protect prime learning space

In the successful-save state, recovery history, learner-work export and a
second recovery button competed with the prediction, Run and Console. On
Lessons 1–3, normal save status is now a small editor-header label; existing
recovery copies are indicated once on Editor tools. Export and copy review
are inside those tools. The actual same panel moves to the run area only
when a save fails or the editor/prediction differs from a newer saved
version. Nothing automatically loads or deletes saved work. The notebook
download is in the lesson-end resource list; editor keyboard instructions
stay close to the editor. No duplicate backup action or routine saved-edit
notice next to Run. Diagnostic labs and other course pages retain their
existing recovery layout.

Verified with seeded recovery history, real exported JSON, injected save
failure and retry, plus a second tab with a different saved prediction.
The exact saved content and recovery copies survived; successful retry or
review returned the panel to its quiet location. Inspected the actual
normal, opened recovery and urgent states at representative phone/tablet
widths and checked the normal path at 320/390/820/1440 in both themes.

## Follow-up: no hidden cross-screen dependencies

The main Lesson 2 grid and input/output tiles previously required selecting
an object, scrolling to its result/highlight, and checking whether the diagram
had changed after editing Python further down the page. This is unnecessary for
a programmer learning CUDA. The main lesson now shows a clearly labelled fixed
2 × 2 starter: host launch, logical grid, static array mapping before/after,
one worked global-index calculation and the skipped fourth thread. Physical
placement examples remain static. Lesson 3's visible thread-path table likewise
shows the fixed four-thread starter rather than silently updating from source
below. The prediction questions also stay constant. The real Console supplies
current-run feedback, including the missing output or the new stride and
thread-1 path derived from the actual source, without claiming a scheduling
trace. Both optional investigation routes retain their explicit interactive
models for deliberate exploration.

Verified immutable worked-example DOM after manual launch edits, at
320/390/820/1440 CSS px in both themes; inspected actual phone/tablet
screenshots. Ran vector addition with full/missing/repaired coverage and
grid stride at four and two threads; local results agreed with the source.

## Lesson 1 re-review against static-first and containment (proposed)

Shared guide revision [dd1507b](https://github.com/snowch/course-and-lab-shared/blob/dd1507b88706fc2c15ca08dc4308845f47f1217a/docs/course-design-guide.md), in particular the static-first and interaction-containment gate. Reviewed current uncommitted built walkthrough, not the archived pilot.

- Learning objective: distinguish CPU/host and GPU/device execution, data and
  code preparation, and the original/device/copied result arrays. The learner
  already knows Python. The eight-stage progression conveys a genuinely new
  lifecycle, but it is a fixed linear sequence with no branching decision or
  meaningful choice. A numbered static lifecycle with source references and
  concrete array states could retain all stages without eight button presses.
- Boundary: the existing worked-example border encloses code, Previous/Next,
  stage title/count, What/Why, CPU/GPU diagram and result. Stepping all eight
  stages left the editable program, prediction and experiment instructions
  unchanged at each measured viewport. This passes the logical containment
  check for these elements.
- Visual containment fails: with the sticky toolbar at the visible top,
  no stage displayed the highlighted source line, controls, explanation and
  full diagram together at the tested viewport sizes. At 390 × 844 the
  vertical span of these parts was 853–994 CSS px across stages; at
  320 × 568 and 390 × 500 the diagram itself extended below the viewport.
  At 844 × 390 mobile landscape the action and whole diagram also did not fit.
  The highlighted source is above the toolbar; e.g., at Compile (390 × 844)
  the active line was at y=-183…-161, versus toolbar y=12…89 and diagram
  y=323…713. At 820 × 1180 and 1440 × 900 more content can fit if scrolled
  differently, but the controls still obscure the linkage when at the top.
  Rendered phone screenshots confirm the highlighted code is off-screen.
- Disposition: prefer a static execution lifecycle before the editable
  experiment, or retain an interaction only if a compact local step can show
  the actual changing value/code excerpt and its action together without
  scrolling (including short viewport/reflow checks). Do not omit compile,
  code load, launch, device write or the distinct copy-back and print stages.
  Keep the editable program and Console separate and fully functional.
  This is a review recommendation, not an implemented change.

### Lesson 1 static alternative (preview only)

Compare `/?visual=static#lesson/first-value` with the unchanged interactive
`/#lesson/first-value`. No learner-facing view switcher. The static flow
uses one continuous sequence of memory states and labelled source operations:
host allocation, device copy, compile/load/launch, device write, copy back,
print. It distinguishes CPU and GPU memory and leaves the original host value
visible in the final state. The diagram describes the fixed starter rather
than adapting silently to edits.

Built and browser-tested at 320, 390, 820 and 1440 CSS px in light and dark
themes without document overflow. Figure heights were 910, 765, 673 and
673 CSS px respectively. Inspected rendered phone and tablet screenshots;
the figure can be read by ordinary scrolling without tracking another
interaction state. Real GPGPU-Sim runs printed the starter 42 and edited
73 plus original 0; the static figure stayed unchanged. Notebook download
and the original eight-stage walkthrough remained available. This alternative
is uncommitted, awaiting learner review.

## Independent relationship-first comparison · 6 Dec 2026 (candidate)

Review pin: current uncommitted foundations preview and shared guide
[22f5915](https://github.com/snowch/course-and-lab-shared/blob/22f59153a223036a151b264c34fd6118efc9b702/docs/course-design-guide.md#make-components-and-relationships-visible),
whose new principle distinguishes architecture/relationships from a procedure.
Initial prerequisites: read and edit Python functions, loops, and arrays;
previous lesson's CUDA concepts only. Reviewed built Chapter 1 from the course
outline through all three lessons and the next transfer lesson. The user
rejected the prior L1 static alternative because code obscured relationships.
No generic guidance or previous candidate was overwritten. Use
`/?review=relationships#lesson/first-value`, `#lesson/vector-add`, and
`#lesson/grid-stride` with the same query to compare; the ordinary URLs still
show the preceding preview and `?visual=static#lesson/first-value` still
shows the earlier static flow. No learner-facing view selector or additional
configuration. The existing learner work, source, case and run state are shared.

### Findings, alternatives and preservation

| Baseline item and learning cost | Desired learning relationship | Candidate disposition and preservation |
| --- | --- | --- |
| L1 “Follow the program”: eight steps, duplicated complete code, What/Why panels and an architecture picture. The static alternative instead puts code and array states in a long vertical chain. Neither makes the host/device boundary continuously easy to see. | Where does code execute, where do the three separate arrays live, and why does the original host array remain zero? | One fixed two-domain picture with separate host/device memory, compiler/loaded code, Python/thread, four explicit labelled connections and a device write. The sole device array has before/after states within the same memory boundary. Original and copied CPU arrays have distinct labels. Keep creation, copy to device, compile to PTX, load, launch, write, copy back and print in three short ordered actions outside the diagram. Keep the complete editable program and three existing experiments. No interactive state to track or duplicated read-only program. |
| L2 “A block groups threads … each thread has a local number within its block and a unique global index”: logical grid, separately listed array mapping, repeated kernel source and two separate physical GPU diagrams. At phone width the learner must remember a global thread from one figure while looking at its array index below. | How do 2 blocks × 2 threads produce global indices 0–3; which array element does each own, and why does thread 3 skip? How do these logical groups differ from hardware placement? | Group the launch, blocks, local/global indices and three arrays in one aligned four-thread column map, with the nonexistent fourth element visibly marked Skip. Preserve exact sum/initial/result values and the global-index formula. Compact two-row placement matrix shows both blocks sharing one SM or separated across two SMs; note this is illustrative, not measured scheduling. Full code in editor and manual full/missing/repaired launches remain. Diagnostic observations and configuration remain in the separate investigation. |
| L3 “Each thread starts at its global index and advances by the stride”: previous fixed table lists one thread per row but does not make the interleaving of consecutive indices apparent, and a separate read-only loop repeats source. | How do four threads partition all nine positions even when there are fewer threads than indices? | Each thread has a column, consecutive indices align across rows; down arrows show +4, with out-of-bounds 9,10,11 explicitly marked Stop. Explain thread 0's next index 12 and avoid implying synchronized iteration rounds. Keep stride product, loop guard, multiply-by-two operation, and inputs 1–9. Manual two-launch experiment and overlap investigation unchanged, complete source below. |

The examples are explicitly fixed, not measured execution or silently
synchronised to edits. Direct observation and interpretation remain local to
the Console, not simulated “live” data in the upper figures. Recovery,
exports, native resources, compiler lab, complete programs and navigation
remain independently reachable. Current shared guidance's static preference
was applied only because the static candidate depicts the relationships
rather than replacing them with prose; the old interactive version remains
available for learner comparison. The candidate is not evidence that
learner understanding has improved.

### Verification

- Baseline worked-example section heights measured on 390 × 844 Chromium:
  1317 / 2474 / 840 CSS px (L1 / L2 / L3). New candidate sections:
  866 / 1281 / 694 CSS px. Counts include explanation, not just diagrams;
  height is a supporting measurement, not the design objective.
- Built with `npm run build`; used actual Chromium screenshots at 320 × 568,
  390 × 844, 820 × 1180, 1440 × 900 and short 844 × 390, light and dark.
  Captured all 30 changed sections and inspected representative phone,
  tablet and desktop layouts alongside full mobile pages, normal editor
  tools and native resources. Corrected clipped table labels and tightened
  diagram connections after initial visual review. The HTML connector
  regression asserts the four link endpoints, arrowhead bounds, label
  clearance and no crossing of unrelated objects. No document/cell overflow.
- `tests/foundation-relationships.test.mjs` exercises the candidate,
  verifies no hidden interactive controls, checks table values, keeps
  fixed example markup unchanged after edits, actual starter and modified
  run outputs, reads generated notebooks, navigates diagnostic routes and
  checks the prior interactive walkthrough still loads.
- Actual GPGPU-Sim outputs: L1 `out = [42.0]`, then `out = [73.0]` and
  original `[0.0]`; L2 `[11,22,33]`, `[11,22,0]`, `[11,22,33]`;
  L3 `[2,4,6,8,10,12,14,16,18]` at both four- and two-thread launches.
  No native GPU claim. Real touch hardware, screen reader testing,
  broad regression and independent learner evaluation remain unverified.
  Dedicated frontend and instructional-design skills were not installed;
  applied the corresponding review directly.

## Four-lesson candidate · separated compiler lifecycle and anchored source

Preview query `?review=sequence`. Actual course outline, section counts,
breadcrumbs, previous/next, completion and progress use the following order:

1. `#lesson/first-value` — Write your first GPU value
2. `#lesson/first-launch` — What happens at the first launch?
3. `#lesson/vector-add` — One thread, one element
4. `#lesson/grid-stride` — Grid-stride loops

The existing 53-lesson outline, relationship comparison query, earlier static
comparison and the detailed `#compiler` lab continue to work with their old
routes; the new candidate has 54 lessons. Completion uses a distinct
`first-launch` record and does not overwrite another lesson's progress.

Shared guide revision 2037164 adds the **Anchor code explanations to visible
source** rule. Review of the previous relationship candidate found code API
names explained after diagrams but without the relevant statement nearby,
and L1 teaching compiler preparation before the learner had isolated the
one-thread memory model. The following candidate addresses those findings.

| Question | Change and preservation |
| --- | --- |
| L1: why does the original array remain unchanged? | Keep the host/device picture with launch, device write, forward copy and copy-back. Remove compiler/load objects, PTX and first-launch wording from its concept diagram and explanation. Introduce only kernel definition, memory-copy APIs and basic launch syntax in four small fixed source snippets immediately adjacent to the explanation, derived from the **actual** starter. Preserve complete editable source and existing three manual exercises. |
| New L2: why can the first launch take longer than repeat execution? | Move preparation and loading here, next in course order. Explain the decorator alongside its visible kernel. Side-by-side native/browser concept diagram distinguishes CPU software boundaries, Numba/LLVM IR vs Numba-CUDA-MLIR/MLIR, PTX, GPGPU-Sim running in Wasm on the CPU, native driver preparation and actual GPU threads. Keep the actual two identical launches visible beside Run, predict which operations happen once, then compare the observed compile/load/execute vs reuse/execute. Do not require editing the fixed diagnostic program: it isolates repeat launch as the sole variable. Full fixed source available, emitted PTX optional after Run, advanced full timeline and wider native investigation retained at the old compiler lab. |
| New L3: which thread owns each index? | Keep column-aligned logical grid and array map plus compact alternative physical SM placement table. Remove launch syntax and guard code from the concept prose/figure; teach exact host call, global-index API and bounds guard with adjacent snippets of the runnable starter. Full editable source and full/missing/repaired exercises remain. |
| New L4: how does the stride cover every index? | Keep the fixed interleaving column map, including skipped out-of-bounds indices. Teach the global index, dimension product and loop with two local code/explanation units. The nine-element starter and manual launch comparison are unchanged; overlapping visits and larger cases remain in the investigation. |
| Native compiler experiment prerequisite | A new optional native notebook uses the same one-value kernel as L1 instead of introducing array grid indexing before L3. It keeps the environment preflight and measures first and five repeat launch intervals using the CPU clock plus synchronisation; copies are outside timed intervals. It does not claim the difference isolates compiler time. The previous advanced array/signature experiment remains in the original compiler notebook. |

The actual source snippets are fixed and visibly labelled; changes in the
editable program do not alter upper diagrams. Readable full programs,
predictions, Run, failures/recovery, console feedback, notebook exports,
previous illustrations, diagnostic routes and later course content were
preserved. Code excerpts introduce the unfamiliar API where its actual
statement is visible. Experiments continue to name exact editable changes
adjacent to the editor rather than introducing new switchers, stepping
controls or an additional editing surface.

### Verification

- Built with `npm run build`. New regression
  `tests/foundation-sequence.test.mjs` measures 40 route/layout combinations
  (320×568, 390×844, 820×1180, 1440×900 and 844×390 CSS px, light/dark, all
  four lessons). No page or local source/table overflow; source and explanation
  pairs are adjacent and fit in the viewport below the sticky header, so the
  instruction does not require recalling an offscreen excerpt. Geometry
  checks verify the L1 link endpoints/label clearance and the compiler
  diagram's directional arrows remain between their intended stages.
- Captured and visually inspected actual mobile, tablet and desktop renders,
  including both themes, full pages, source pairs and post-run compiler
  observation. Removed unintended blank space between the browser compiler
  and simulator after the first render inspection.
- Course navigation: outline first four entries correct, all forward and
  backward links correct, saved new L2 completion survives reload. Prior
  relationship preview retains three lessons and four host/device connectors;
  detailed `#compiler` retains full timeline.
- Actual GPGPU-Sim: L1 `42`, then edited `73` and unchanged original `0`.
  New L2 `42` and real ordered events `compile,load,launch` followed by
  `compileReuse,launch` with the same compile identity; inspected actual
  emitted PTX. Repeat Run reused the ready toolchain but compiled the kernel
  again as intended. Browser operation durations are labelled as such, not
  physical GPU time or simulated cycles. Downloaded and read the new native
  notebook: uses same one-value kernel, explicit synchronisation and no
  premature grid-index APIs.
- New L3 printed `[11,22,33]`, `[11,22,0]`, `[11,22,33]`; new L4 printed
  `[2,4,6,8,10,12,14,16,18]` on both four- and two-thread launches. All upper
  worked-example markup stayed unchanged after edits.
- Scope is a local candidate, not publication or demonstrated improvement
  in independent learner outcomes. No native GPU timing measured, real-device
  touch or assistive technology validation. No full suite run.

## Promoted four-lesson sequence

The accepted four-lesson candidate is now the default course path (not a
query-string variant). The canonical catalog contains 54 lessons, 25 in the
CUDA programming part. The first-launch lesson follows first-value and
precedes vector-add; all prior lesson slugs and learner-work keys remain
unchanged. The old preview-only static/code-heavy alternatives no longer
render. The optional detailed compiler and diagnostic labs remain at
`#compiler`, `#investigate/vector-add` and `#investigate/grid-stride`.

### Full visual review after promotion

The user's screenshot showed the native notebook download button flush
against the preceding section divider. The new first-launch resources
section has the heading “Optional native GPU experiment”, purpose before
action, and the same top padding and reading rhythm as other sections.
The first source section divider now spans the lesson reading width.
The emitted PTX disclosure has a bounded, consistently styled code region
and an explicit local scrolling instruction.

Captured the full rendered article, resource section and footer for each
of the four routes at 320×568, 390×844, 820×1180 and 1440×900 in each
theme (32 article combinations). Reviewed full-phone contact sheets,
tablet and desktop layouts, resource/footer crops, expanded references,
GPU investigations and editor tools at 390 and 820. Actually ran all four
starter experiments in GPGPU-Sim and reviewed the browser Console and
compiler comparison, including expanded emitted PTX and full program.
Rebuilt after spacing and code-panel fixes and recaptured the layouts.
No page-wide overflow; the new notebook button is separated from the
divider, including at 320 CSS px. Screenshots are local review evidence
under `/tmp/promoted-review/`; no native hardware or real-device
accessibility claim.

Observed starter outputs: L1 `[42.0]`, L2 `[42.0]`, L3
`[11.0,22.0,33.0]`, L4 `[2.0,4.0,6.0,8.0,10.0,12.0,14.0,16.0,18.0]`.
L2 observed compile, PTX load and execute followed by reuse and execute;
all elapsed times describe browser operations, not hardware GPU time.

### Regression status at preview handoff

Canonical targeted browser batch: 30/30 passed (including course order,
saved completion, every editable starter notebook export, recovery,
fixed example independence, diagnostic interactions and actual runs).
Additional resource-spacing and emitted-PTX scrolling regressions passed.
`npm run test:runner`: passed all authored editable fixtures and dedicated
repeated-launch trace plus its offline/edit/failure/stop checks.
Broad `npm test` was started; one stale 53-entry/old-walkthrough test
assertion was updated and its 32 responsive journeys passed on recheck.
The wider suite remains in progress at handoff; do not mark it green or
publish/merge until verified. Learner-work legacy handoff received a targeted
passing recheck without redirecting the actual canonical lesson.

### Merge review

The broad local test run was interrupted after preview handoff; its completed
checks included deployment retention/recovery, navigation, code runner, AI
and architecture journeys, and native-download recovery. The one stale
advanced-layout assertion was corrected and all 32 affected journeys passed
on recheck. The learner-work legacy handoff test passed after its test-only
navigation correction. Native CPU-side validation also passed:
`tests/test_notebooks.py` (9 tests, 37 core and 118 extended notebook
exports) and `scripts/check_native.py --ptx --cpu-only` (17 PTX kernels
and the additional native investigations/compiler lab).
The full hosted browser/native CI workflow remains the release gate;
these results do not establish native GPU timing or learning effectiveness.
