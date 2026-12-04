# CI synchronization correction (#119/PR176)

Hosted run [47426131742](https://github.com/snowch/cuda-python-lab/actions/runs/47426131742), exact previous PR head `8f90de60646d676f9a4d262204758f4f2e91ccbb`, failed only new test 177 at `residual-quality.test.mjs:155` after reload on `mastery-graph-replay`: visible `#prediction` was empty instead of the expected saved independent note. Actual native gate passed. Full recorded npm test output included; 205/206 pass, no other failure. No gate bypass.

## Diagnosis (actual browser, not inferred from success counts)

Reproduced on Node 22.23.5 and the locked Playwright Core 1.65.1 Chrome for Testing 159.0.8154.6, the same browser version as hosted CI. `hostlike-before` is the unmodified old test naturally passing 2/2; the timing race is not guaranteed on every run. `reproduce.mjs` (actual script, requires the preserved checkout at `/workspace/impl-quality`, or adapt its absolute import) uses the existing two-tab `holdTransaction` helper to deterministically delay the final case reselect and records actual IndexedDB/localStorage, not a simulated save. `reproduce.log` is its raw exit-0 run. Phases:

1. Commit the note for Held out, `model-5`, IndexedDB and mirror revision 1, case index 5.
2. Commit the first case, Four repeats, revision 2, case index 0; the independent note still exists under `caseAnswers[slug]['model-5']`.
3. Block a write transaction in a second tab, immediately reselect Held out and fill transient model answer. The note appears from in-memory case answers, while status explicitly says `Saving learner work…` and mirror still has revision 2, case index 0, independent note intact.
4. Intentionally reload **before** this pending selection saves, accepting the genuine `beforeunload` unsaved warning, releasing the lock after navigation commits. The reloaded route selects the last committed Four repeats and its visible note is empty — the exact CI symptom. Both actual `work/current` checkpoint and mirror remain revision 2 with the saved independent note intact.
5. Reselect Held out; note reappears and actual checkpoint/mirror advance to revision 3, case index 5.

Production is preserving the existing durable note and restoring the last confirmed selected case. The original regression waited for saving the note, then switched model cases twice, then reloaded without waiting for the last selected case to be saved. The in-memory note on the reselected case was NOT evidence of that case-index commit. No production persistence, runtime, model or learner-visible change proposed; actual accepted unsaved-navigation warning works. No false claim that every unsaved case transition must survive an intentional discard.

## Correction and verification

Test-only commit `3762691afcad38a0a94f21801ef167a65d334b40`, `test-sha256.txt` exact byte identity. `correction.patch` is the actual test-only delta from the previous PR head. Wait for the saved status **after** final case reselect, read actual IndexedDB transaction to completion and its exact localStorage mirror, check both case selection index and note at identified case ID, then assert restored selection (pressed model button + case label for calculated-only, Python starter select for functional), original note equality and cleared transient input. Read after reload and compare exact durable revision, case and note. No blind sleep, automatic conceptual case reselect, or weakened assertion. For the graph journey a second tab deliberately holds the transaction until the reselect reports unsaved, asserts the previously persisted case and retained note, then releases the lock and tests actual eventual committed state before reload. This makes the adverse schedule coverage deterministic.

Reproduction of the corrected focused test (screenshot/B evidence of unchanged application already archived):

```sh
npm run build
# Install project-pinned Chromium if absent, use Node 22 for parity with CI.
npx playwright-core install chromium --no-shell
CUDA119_EVIDENCE=/tmp/quality119-sync node --test --test-concurrency=1 --test-timeout=180000 tests/residual-quality.test.mjs
```

`hostlike-harness-attempt` retains the initial correction attempt which failed because convenience `browser.newPage()` contexts cannot open another page; explicit `browser.newContext()` then `context.newPage()` corrects only test setup. `hostlike-after` (0) is actual final 2/2 pass, 28.8 s, browser 159.0.8154.6 / Node 22.23.5. `corrected-layouts.json` includes all 64 matrix rows, eight independent exact note/checkpoint/mirror/reload observations; graph delayed revision 11 case 0 with model-5 note → committed revision 12 case 5 → restored exact revision 12 case 5 with same note. Eight original wrong/correct gate and transient reset checks preserved. Screenshot `mastery-graph-replay-answer-scope.jpg` is the actual reloaded graph result in that run. Other changed-path screenshots are not duplicated: unchanged application source from previous head; full earlier 80 captured and independently reviewed. Exact previous app build identity `tested-application-release.json`; test bytes linked by test SHA. Full **new exact-head** hosted required CI and independent review still mandatory before merge.

Raw logs deliberately preserve original whitespace/errors; hashes in `SHA256SUMS`.
