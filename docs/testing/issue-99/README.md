# Issue 99 — shared-slot producer, barrier, and consumer

> **Historical submitted-revision evidence.** The independent reviewer corrected an oversimplification about exited threads versus live threads bypassing a barrier. See [the review correction and refreshed evidence](review/README.md) for the current technical explanation. The original raw evidence and screenshots below are preserved as an archive of the reviewed revision, not current guidance about barrier semantics.

Application revision: `c856b8fb3d6ffb4dda89968cffde260ecb805b8d`. Baseline merged main: `e4b22acdb8cd0a64320024af90e8ad68932906b8` (#97). All code and UI changes are bounded to sync-debug except shared registration and a stronger existing notebook test for the new worked kernel.

## Acceptance evidence

| Criterion | Verification |
|---|---|
| Every logical lane, block-local slot, producer, consumer, output, barrier | [Model and browser tests](../../../tests/sync-debug.test.mjs). Independent index formula computes the expected array; test loops every lane of both blocks for both valid fallback values. Four logical launched threads even in partial Block 1; fallback writer lane 3 arrives and skips out-of-range output. Lane 2 reads slot[3]; in the full case lane 3 reads its own block's slot[0]. |
| No deterministic execution of faulty variants | Model-only early return: absent producer and nonuniform participation are distinct; no predicted faulty array. Missing-write/all-arrive example isolates the absent producer. Full n=8 never triggers the condition. Source stages are not scheduling events or measured barrier arrivals. No faulty CUDA program executed. |
| Actual real simulator and compiler | [Structured raw results](runs.jsonl), [full log](runs.log), [independent scalar oracle](oracle.json). Full 8: [1,2,3,0,5,6,7,4]; partial 7: [1,2,3,0,5,6,-1]; partial fallback edit: [1,2,3,0,5,6,-9]. Real full-case run with shared edited kernel, then restored partial starter run. Raw records contain exact source, case ID, run ID, stdout, PTX and successful launch config. No inference from launch metadata about per-thread arrival. |
| Current vs stale/custom, recovery and notebook | Focused test exercises source gate, direct editing, stale report hidden, per-case saved predictions, prepare/Undo, restore/Undo, switching cases and actual restored run. Notebook download asserts full edited program and sentinel objective, starter case shape/dtype and source. Full notebook and runner suites preserve legacy routes and the Lesson 2 inspector. |
| Responsive interaction | [Visual results](visual.json), [screenshots](screens/), [reproducer](visual.mjs): 320/390/820/1024/1440 × light/dark, native Chromium 200% zoom in both themes (not CSS zoom), touch and keyboard selection, one local step pair, local focus/scroll, no horizontal root or code/panel clipping, targeted axe no violations. Actual full, partial and edited fallback browser runs at 390 and 820 in both themes. No connectors introduced. |
| Offline upgrade | [Upgrade evidence](offline.json), [reproducer](offline.mjs), [log](offline.log): install baseline, save edited kernel + case + prediction + completion and actual prior result, restart into new offline release, preserve original exact result identity, run new program offline, restore/Undo. 42 media hashes intact. Manifest payload 57,521,661 → 57,538,107 bytes (+16,446); only two new JS modules, no removed paths. |
| Regression and compilation | [Full suite 109/109](npm-test.log), [runner](runner.log), [notebook CPU checker](notebook.log), [native CPU-only PTX](native.log), [historical replay](guided-runs.jsonl), [comparison](guide-comparison.json). The existing historical ledger remains untouched; the replay compares stable task/source/result fields separately from the intentionally improved learner copy. CPU-only compilation is not native hardware execution. |

## Learning and design review

Applied repository-recommended Frontend Design (consistent hierarchy/typography,
stable local stepper and paired text-labeled cells rather than crossing
connectors; direct touch/keyboard selection) and Instructional Design (small
concrete example before prediction, separate stages, predict → run → compare).
Reviewed rendered course outline, Lesson 1 and Lesson 2 reference interactions,
preceding precision lesson, sync-debug, and following fusion lesson. Visual
evidence includes both themes at phone/tablet. Lesson 1's chronological
Previous/Next directly explains source, and Lesson 2 separates the logical model
from actual Console. This lesson uses the same one local step sequence plus
direct thread selection; guided task control remains for prior task identity.

First-use map:

| Prior or visible first use | Teaching role |
|---|---|
| Prior lessons: grid, blocks, thread indices, shared memory and barriers | Re-established here with four threads per block and explicit local lane number (not warp lane), global i=4×block+lane. |
| Lesson header | Distinguishes array output bounds from logical launched threads. Defines block-private scratch. |
| Model intro, before prediction | Defines slot[lane] producer/consumer and modulo wrap with lane 2 and lane 3. Defines fallback as value for out-of-range index, and separate output store bound. Names cuda.syncthreads ordering and block scope; all four threads arrive in this algorithm. |
| Worked code and phase 1 | Select block/lane; see actual source line and all four selected block slots with writer/value labels. |
| Phase 2 | All threads participate, including the out-of-range one; no timing/order claim. |
| Phase 3 | Trace consumer read to destination or skipped output, distinguish local slots and device-array indices. |
| Early-return conceptual counterexample | Separate missing slot and absent participant, highlight lane 2 dependency, no defined output prediction. Missing-write/all-arrive contrast isolates storage defect. Full case cannot expose boundary defect. |
| Run the experiment | Explicit full then partial case; predict, Run, compare actual out[6]; change only the fallback to −9, predict and inspect every output. Restore/Undo and guided tasks retained. |
| Console | Source/case exact reference comparison; stdout remains actual. Does not certify barrier arrivals. |
| Notebook | Same prerequisites before prediction and source/result checking. Native optional tooling/capability limits explicit, no guaranteed hang or diagnostic. |

Sentence review: replaces the earlier question that conflated a missing shared
value with a barrier defect. The new header separates bounds/launch; each intro
sentence defines lane, index, slot ownership, next-lane wrap, fallback and
synchronization before the local stepper. Each What reports a bounded modeled
source stage; Why explains producer, ordering or guard. The counterexample
explicitly states it is not actual run evidence, names the missing writer and
missing participant separately, and stops before a faulty output. The
practical steps name exact cases, edit, Run and comparison. Recorded walkthrough
is labeled seven-output starter and not an edited-program trace. Source model is
withdrawn for unknown edits; the real editor and Run stay available. No new
kernel, simulator instrumentation, video, timing backend or cross-lesson redesign.

## Reproduce

```sh
export PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium
npm test
npm run test:runner
SYNC_EVIDENCE=1 node --test tests/sync-debug.test.mjs
python tests/test_notebooks.py
python scripts/check_native.py --ptx --cpu-only
GUIDE_EVIDENCE=file:///tmp/issue99-guide/ node docs/testing/issue-45/run-guides.mjs
node docs/testing/issue-99/visual.mjs /tmp/issue99-visual /path/to/axe.min.js
node docs/testing/issue-99/offline.mjs /path/to/merged-main-dist dist /tmp/issue99-offline
```

[Initial notebook check](notebook-initial.log) and [initial guide replay](guide-initial.log) exposed two genuine harness/integration mismatches:
the old all-case notebook test expected hidden starter excerpt text rather than
the new full worked kernel; it now tests the exact kernel as for other modeled
lessons. The historical replay found starter prompt text was inconsistent with
caseQuestion; starter wording now matches, revised variant prompt remains
source-specific. Historical recorded evidence is not rewritten. The 96-record replay matches the #96 accepted ledger on every stable field; only sync-debug records 89 and 90 change action/evidence copy. Replay SHA256 ec6b9f8291579dae1f752384dc20fafcb88667cdd298d6dd5b6c9b0a2557a306; prior accepted SHA256 4682b8e9de6fdd35bc809546c6524d7d412971612212080575403bd04626f3cc.

Limits: real GPU, Compute Sanitizer, physical devices, assistive speech, human
audio review and independent learners not verified. Chromium touch emulation
and axe do not replace these. This is not the M2 human release gate.
Recommended GPT-6.2 Astra high configuration not verifiable in this runtime.
Independent reviewer and exact-head CI decide guarded merge.
