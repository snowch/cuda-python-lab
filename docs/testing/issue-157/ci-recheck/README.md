# PR #158 CI correction — completion persistence

Prior reviewed head `0482f05cecae09448214e2d5222434b76a7f1ca4`:
[required CI run 47123917269](https://github.com/snowch/cuda-python-lab/actions/runs/47123917269)
failed in build/npm test, 201 of 202 passed; native-mlir succeeded. Test 28 failed
at the assertion that the advanced calculated chapter remained checked after reload
([raw excerpt](ci-failure-excerpt.log)). All other tests, including the 32 responsive
journeys, passed in that CI. Do not use the old approval to merge a new head.

## Diagnosis and bounded correction

The offline test awaited acknowledgement for the prediction, checked completion,
then immediately reloaded without awaiting persistence of that newly checked
completion. Checking the control is optimistic UI state, not a durable save.
`src/learner-work.mjs` commits asynchronously via IndexedDB; `src/app.mjs`
explicitly displays “Saving progress…” for a pending completion and “Progress
saved in this browser.” only when the checkpoint confirms it. An immediate reload
can interrupt a pending write. The UI already warns when work is unsaved. This is
a missing synchronization point in the test, not evidence of failure after an
acknowledged save. The original test passed once locally (see raw reproduction
attempt; nondeterministic, no claim of local reproduction). The corrected test
waits for the lesson-specific durable acknowledgement, asserts checked state
before reload, and retains all original prediction, checked-state, offline,
calculated-only and actual-run assertions. No timeout inflation, retries in CI,
assertion removal, global storage changes or production code changes.

## Verification

Clean local source commit `9f724b7e25c674ba504ae679a25fb1ad53ca2616` tree
`136c5dc19ed045cd5584a2fdf6dc62c6081f219e` is the corrected test source.
Build and two independent fresh Chromium 159.0.8154.6 offline test executions
passed (each traversing all 41 routes, confirming the two saved notes/completions
after reload and offline, and performing two fresh actual simulator runs).
First execution raw [offline ledger](offline.json) and screenshots of the
durably saved [atomic chapter](mastery-atomic-ordering-completion-saved.jpg) and
[graph chapter](mastery-graph-replay-completion-saved.jpg) were captured and
personally inspected. Exact hashes of all 21 runtime assets and five accepted
model files match the prior recorded manifest. Production code and all prior
evidence are unchanged. The earlier locally launched full suite was interrupted
with a partial log (including a build-determinism failure while the checkout head
was being changed to add evidence); it is not a completed local regression
result. The required full CI on the new PR head is the regression gate.

Subsequent evidence-only commit records these artifacts; no change to learner
content, model, runtime or test besides the synchronization described above.
Independent exact-head re-review and required CI remain necessary.
