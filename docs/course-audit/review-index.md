# Course improvement audit register

The [shared course design guide](https://github.com/snowch/course-and-lab-shared/blob/main/docs/course-design-guide.md) is the canonical
generic standard. The [CUDA-specific guide](../course-design-guide.md) adds course implementation contracts. Its [clear wording and uncluttered UI criteria](../course-design-guide.md#headings-and-clear-wording)
apply to every learner-facing page and notebook. [AGENTS.md](../../AGENTS.md)
adds the repository's operational review and verification requirements.

This register locates the earlier improvement audits, their evidence and the
current review work. It is a map, not a new set of competing guidelines.
Historical audits keep their original revision, findings and scope; a closed
audit issue means its agreed audit was delivered, not that the evolving course
has no remaining learning-design defects.

## Existing audits and evidence

| Audit | What it covers | Location / status |
| --- | --- | --- |
| End-to-end independent course audit (#40, 28 Nov 2026) | Lesson-by-lesson correctness and pedagogy, experiment flows and saved work, walkthroughs, visual opportunities, native limitations, prioritised curriculum roadmap. | [Report](README.md), [lesson review](lessons.md), [experiment matrix](experiments.md), [walkthrough review](walkthroughs.md), [roadmap](roadmap.md), [verification](verification.md). Parent [#40](https://github.com/snowch/cuda-python-lab/issues/40) remains open; use the archived baseline and later reconciliation, not its old findings as a current defect list. |
| Independent visual and learner-flow regression audit (#58) | Responsive layout, touch and keyboard, state recovery, direct interaction, before/after evidence and remaining discoverability issues. | [Quality audit report and execution archives](../testing/quality-audit/README.md); [#58](https://github.com/snowch/cuda-python-lab/issues/58) closed. |
| Concept continuity and mobile inspector/timeline audit (#105) | First-use concepts, Lesson 1 to Lesson 2 and grid-stride, synchronization, model versus real runner evidence, debugger/profiler vocabulary, local mobile interactions. | [Tooling and learning review](../testing/quality-audit/tooling-learning/README.md); [#105](https://github.com/snowch/cuda-python-lab/issues/105) closed. |
| Full-course conceptual progression, wording and mobile UX audit (#119) | Route/prerequisite register, sentence-specific defects, learner flow, exports, assessment and evidence limits; subsequently reconciled accepted fixes against the expanded course. | [Original audit](../testing/quality-audit/full-course-continuity/README.md), [4 Dec residual review](../testing/quality-audit/full-course-continuity/residual-2026-12-04.md), [residual evidence](../testing/quality-audit/full-course-continuity/residual-119-evidence/README.md). [#119](https://github.com/snowch/cuda-python-lab/issues/119) closed; its report explicitly records unverified states. |
| Teach as simply as possible (#178) | Reduce navigation/configuration overhead; visually teach the smallest useful example, preserve real code, predict/run/observe/explain, prevent premature forward detours. | [Foundation pilot and follow-up evidence](../testing/issue-178/README.md), [PR #179](https://github.com/snowch/cuda-python-lab/pull/179) (Lessons 1–3 and compiler lab), [PR #180](https://github.com/snowch/cuda-python-lab/pull/180) (Lesson 2 ending). Both PRs merged. [#178](https://github.com/snowch/cuda-python-lab/issues/178) remains open for a page-by-page review of the current course. |
| Lesson 2 wording and uncluttered UI follow-up (6 Dec 2026) | Sentence-level wording, local experiment controls, duplicated feedback, hardware explanation, optional investigations and notebook wording; actual simulator comparisons. | [Findings and observations](../testing/issue-178/lesson-2-wording-review.md). Targeted review recorded; proposed changes still open under #178 (no implementation in this review). |
| Chapter 1 content-quality follow-up (6 Dec 2026) | Continuous foundations journey, Lessons 1–3, linked compiler lab, first-use register, exact wording and UI issues, diagram opportunities, actual browser runs and exported notebook review. | [Chapter 1 findings and evidence](../testing/issue-178/chapter-1-content-review.md). Pending corrections under #178; reuses Lesson 2 review above. |
| Shared-guide re-review · Lessons 1–3 (6 Dec 2026) | Simplification, mental-model cost, specialist tools relocated, core and advanced experiment preservation, visual and functional checks | [Uncommitted preview review and preservation map](../testing/issue-178/chapter-1-refinement-preview.md#shared-guide-re-review--specialist-information-and-navigation). |
| Four-lesson foundation sequence (6 Dec 2026) | Relationship-first diagrams, visible source, standalone first-launch compiler lesson, canonical sequence and complete rendered layout review | [Implementation and verification](../testing/issue-178/chapter-1-refinement-preview.md#promoted-four-lesson-sequence). Uncommitted local implementation; no native hardware timing. |
| Memory and execution · Lessons 5–7 | Sentence/first-use review, fixed host/device/sector/warp relationships, direct Python experiments, relocated specialist investigations, full rendered layout and notebook review | [Candidate and preservation map](../testing/issue-178/memory-execution-review-preview.md). Learner accepted; canonical routes and regression coverage updated. |
| Parallel patterns · Lessons 8–10 | Static reduction rounds, fixed counter routing and two-thread ordering, aligned prefix/destination table; direct Python experiments and separate simplified investigations | [Preview review and preservation map](../testing/issue-178/parallel-patterns-review-preview.md). Learner accepted; canonical routes and regression coverage updated. |
| Reusing data and computing probabilities · Lessons 11–13 | Fixed shared-tile hand-off, dot product and reuse fan-out, softmax normalization; bank/edge, reused-input and wide-row investigations | [Review and preservation map](../testing/issue-178/reuse-probabilities-review-preview.md). Learner accepted; canonical routes and regression coverage updated. |
| Design, debug and tune kernels · Lessons 14–18 | Fixed indirect lookup, halo producers, float32 rounding, barrier participation and intermediate paths; direct edits and specialist investigations | [Review and preservation map](../testing/issue-178/design-debug-tune-review-preview.md). Learner accepted; canonical routes and regression coverage updated. |
| Independent mastery, architecture, performance, AI, inference, Jetson and distributed · remaining 36 routes | Fixed worked relationships, local complete calculations and checked independent problems; direct code path, retained recovery and notebook evidence | [Review and preservation map](../testing/issue-178/remaining-course-review.md). All canonical routes reviewed. |
| Calculation-only lessons · editor value review | Six proposed runnable examples; seven retained as calculated or native-only to avoid learner tax | [Review and tested CPU reference prototypes](../testing/issue-178/calculated-lesson-editor-review.md). Six editor-based experiments implemented; original calculation cases retained separately. |

| Distributed · two simulated GPUs (51, 53) | Direct CUDA Python device selection, isolated WASM instances, explicit host-staged collectives; preserve topology/scaling models | [Review and evidence](../testing/issue-178/multi-device-review.md) · [NVLink feasibility](../research/distributed-gpu/nvlink-feasibility.md) |

| Distributed · portable peer-copy experiment (52) | Standard CUDA Python peer-copy API, same-source backend comparison, run-bound model estimates and explicit host fallback | [Peer transport review](../testing/issue-178/peer-transport-review.md) |

The [interface review](../review.md) separately preserves the shared header
and status-control design history. Other lesson-specific verification, model
checks, recordings and native artifacts remain in `docs/testing/issue-*/`.
See the individual linked audit for the appropriate pin, coverage and
limitations.

## Review gates to reuse

| Check | Canonical criterion |
| --- | --- |
| Cognitive load, repetition, lesson ending and prerequisite order | [Teach each concept as simply as possible](../course-design-guide.md#teach-the-concept-as-simply-as-possible) |
| Necessity of every item, simpler alternatives, preservation map and full before/after learner flow | [Simplification audit](../course-design-guide.md#simplification-audit) |
| Sentence purpose, exact actions and comparisons, completeness of referents, conditions and feedback | [Clear wording and uncluttered UI](../course-design-guide.md#headings-and-clear-wording) |
| Small runnable cases, local questions, prediction, editable code, results and reversible preparation | [Experiments and editors](../course-design-guide.md#experiments-and-editors) |
| Identify prose that needs a visual explanation; specify its question, relationships, values, placement and replacement text | [Concept diagrams](../course-design-guide.md#concept-diagrams) |
| Code/diagram correspondence, connector clearance, visual presentation and recordings | [Diagrams and recordings](../course-design-guide.md#diagrams-and-recordings) |
| Optional resources and next lesson | [Optional resources and lesson ending](../course-design-guide.md#optional-resources-and-lesson-ending) |
| Touch/keyboard, stable focus/scroll and direct exploration | [Lesson 1 reference gate](../course-design-guide.md#lesson-1-reference-gate-direct-manipulation) |
| First-use sequence, logical/hardware distinction and actual runner versus model evidence | [Concept dependencies and CUDA inspector](../course-design-guide.md#concept-dependencies-and-cuda-inspector) |
| Errors, recovery and state preservation | [Runtime status and saved work](../course-design-guide.md#runtime-status-and-saved-work) |
| Responsive layouts, navigation and verification limits | [Adoption and verification](../course-design-guide.md#adoption-and-verification) and [AGENTS.md](../../AGENTS.md#verify-and-report) |

## Record future reviews

For each route or coherent chapter, record the pinned build/revision, learning
objective and prerequisite concepts, smallest runnable example, and the
continuous learning path through instructions, diagram, controls, editor,
Console, notebook and next lesson. List exact wording or UI states, what the
learner must infer, learner consequences, specific proposed corrections, and
priorities. Investigate simpler alternatives and record the preservation map
for required learning, optional capabilities, accuracy and recovery. Link to existing defects rather than creating duplicates. Separate
accepted fixes, new findings, candidates and untested scope. Store reproducible
steps, observations and screenshots, link the implementation PR and tests when
available, and explicitly note any remaining real-device, native hardware or
independent learner evaluation. A source audit, historical capture or passing
functional test does not on its own establish learning effectiveness.

Update the register when a new audit lands or a finding is implemented. Do not
repeat an expensive accepted matrix simply to produce another archive; recheck
affected journeys and genuinely missing coverage on the current revision.
