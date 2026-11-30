# Issue 96 — actual functional launch observations

Application revision tested (full suite, real runner, visual/state and offline evidence): `cfc5ee3094a25d28e5a4d587199ac2d3784d50c2`.
Merged-main comparison revision: `17aa568a98446056242330d4c5fdf5411eda4a17`.
All screenshots and recorded stdout/PTX come from actual Chromium/Playwright runs of these builds; no fixture is substituted for a real runner. The separate device-unit mock tests the ABI return-code cases.

## Acceptance evidence

| Criterion | Evidence |
|---|---|
| Successful functional boundary, schema, ordinal, integer x/y/z, safe product, defensive snapshots | [Automated tests](../../../tests/launch-observation.test.mjs) and [raw focused run](runs.log). The mock verifies the actual six ABI dimension arguments and does not record a rejected compiler, link, cap or nonzero simulator result. The production device calls the same ABI with the dimensions used to build each record. |
| Exact source/case/run identity, actual compiler and simulator | [Raw JSONL](runs.jsonl) contains full executed source, case, distinct run IDs, versioned records, independently asserted stdout and compiled PTX. [Independent scalar oracle and source hashes](oracle.json) recompute every expected result. |
| Pending, stale, failed, cancelled, zero and arbitrary sources | [State journey](states.json), [screenshots](screens/states/), [script](states.mjs), [focused logs](runs.log). The real failure is a Python exception after two actual launches, so partial PTX/error remain and the launch report is withheld. Stop preserves the prior result. Legacy or invalid records are unavailable, not zero. |
| Source prediction vs actual grouping | 2×2 and 1×4: 4 logical threads, independently expected sums 11,22,33; 1×2: 2 logical threads, output index 2 stays 0. Custom renamed kernel launches twice with different dimensions; source map is withdrawn, actual metadata is still displayed. Compare grid and block separately, not just the total. |
| Responsive + accessible interaction | [Visual results](visual.json), [matrix screenshots](screens/matrix/), [script](visual.mjs). 320/390/820/1024/1440 CSS pixels × light/dark: actual run, keyboard disclosure, stable local scroll/focus, touch disclosure, stale after Apply, no root/local clipping, zero targeted axe violations. Native 200% zoom both themes at DPR 2 and 720 CSS px, screenshots captured by CDP rather than CSS zoom. |
| Offline, preserved learner work and media | [Upgrade journey](offline.json), [screenshots](screens/offline/), [script](offline.mjs), [log](offline.log). Old exact case/source/prediction/completion/stdout retained; legacy result classified unavailable; prepare/Undo and restore/Undo; tiny real offline run and verified after reload; 42 media hashes unchanged. Manifest payload 57,513,866 → 57,521,661 bytes (+7,795), only new file launch-observation.mjs, no removed files. |
| Existing runner and notebooks | [Full suite 106/106](npm-test.log), [actual runner suite](runner.log), [CPU-only PTX](native.log). Full suite tests all case notebook exports and notebook/learner-work preservation; CPU-only compiler verifies 17 PTX kernels, native tile/fusion/debugging and optional compiler lab. |
| 96 historical guide records | [Replay log](guide.log), [raw ledger](guided-runs.jsonl). SHA256 `4682b8e9de6fdd35bc809546c6524d7d412971612212080575403bd04626f3cc` matches previous accepted replay in [#93 evidence](../issue-93/guided-replay.log), unchanged. The original historical #45 committed ledger is intentionally not rewritten; its only differences from this replay are records 29 and 32, the previously updated divergence lesson (source and output). Stable run fields stay unchanged from the accepted replay. |

## Learning and design review

Applied repository-recommended **Frontend Design** (keep a single purposeful
Console disclosure with existing typography/spacing, ordinary ordered list for
actual chronological launches, wrap dimensions, no extra dashboard) and
**Instructional Design** (one new concept at a time; predict, run, compare;
feedback beside actual output rather than abstract definitions). Read the built
course outline, Lesson 1, Lesson 2 and Lesson 3; [visible heading/text records](course-context.json),
and context screenshots show sequence. Existing Lesson 1 Previous/Next stepper
is chronological. Lesson 2's independent logical-index exploration is direct
touch/keyboard selection rather than an unrelated stepper; inspect [phone and
tablet references](screens/matrix/) both themes. No connector or diagram is
added or changed; prior geometry tests remain in the full suite.

First-use/concept sequence:

| First visible use | Explanation / learner action |
|---|---|
| Lesson 1 single kernel/thread and host launch | Prior prerequisite: one GPU function invocation writes one value, actual Console output. |
| Lesson 2 "From one thread to many" | Explicit block, grid, local thread number, actual three arrays and launch. |
| "Where blocks can run" | SM terminology and alternative illustrative placement; not captured SM identity. |
| "Give each thread its own index" | x direction then blockIdx.x, blockDim.x, threadIdx.x, worked index and cuda.grid(1) shorthand. |
| Source-derived Launch Statistics | Unused y/z dimensions are 1, counts calculated from source; no measured hardware claims. |
| Practical task | Choose 2×2, 1×4, 1×2, apply, predict, run; fourth instruction says exactly where to see actual launch counts and what to compare. |
| Console, after actual stdout | Optional functional launch disclosure; explains completed records and (x,y,z), positive provenance, matching prediction or absent/mismatched model; warns against hardware/timing/correctness inference. |
| Lesson 3 | Continues with visits per index and loop, unaffected. |

Sentence-level addition review: the practical instruction tells learner where to
find the record; the next sentence names grid/block comparison; the final
question asks which equal totals have different grouping. State copy
distinguishes fresh, waiting, failed, stopped, stale, unavailable and completed
without launch. The observed status explains how to read dimensions, then lists
actual kernel and ordinal, and compares recognized source with recorded
arguments. The custom message explains the missing source model, not a runtime
failure. The final two sentences delimit functional evidence and direct learner to
stdout. No new abstraction before the real task, no inferred physical scheduling.

## Reproduce

From application commit above, using Node 24 and Chromium 156.0.8078.79:

```sh
export PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium
npm test
npm run test:runner
LAUNCH_EVIDENCE=1 node --test tests/launch-observation.test.mjs
python scripts/check_native.py --ptx --cpu-only
GUIDE_EVIDENCE=file:///tmp/issue96-guide/ node docs/testing/issue-45/run-guides.mjs
node docs/testing/issue-96/visual.mjs /tmp/issue96-visual /path/to/axe.min.js
node docs/testing/issue-96/states.mjs /tmp/issue96-states
node docs/testing/issue-96/offline.mjs /path/to/merged-main-dist dist /tmp/issue96-offline
```

Test-harness corrections: the first browser suite with the correct executable passed 105/106; [the sole Gather failure](npm-test-initial.log) was an immediate visibility assertion before startup mounted the page. [The isolated unchanged test passed](gather-recheck.log); the final test waits for the exact same visibility assertion and the clean full rerun passed 106/106. Oversized launches retain their existing cap error before record construction; the final focused unit test covers extreme dimensions. The context-only outline and neighboring lesson text captures were taken on the preceding application revision 6b892a5; the subsequent production change was the launch-cap check only. The final full matrix and state screenshots use cfc5ee3.

 the first offline harness run blindly toggled an
already-open disclosure restored by the reading-state mechanism after refresh;
the actual saved report and UI status were correct. The final script checks
the open state before interacting and waits for the actual observation. Initial
full suite invocation omitted the locally installed Chromium executable path,
so browser launches failed; the actual rerun uses the explicit path. No tests
were weakened; the stale assertion waits for the actual Apply transaction.

Limitations: no native GPU, profiler, debugger, physical touch devices,
screen-reader evaluation, new audio or independent learner evaluation.
Chromium touch emulation and axe do not substitute for those checks. The
simulator nonzero return-code path is a unit double; actual Python exception,
cancel and no-launch are real browser runs. Requested GPT-6.2 Astra high
configuration is not observable/verifiable in this execution environment.
CI and independent reviewer must check the exact final PR head.
