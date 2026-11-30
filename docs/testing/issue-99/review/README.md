# PR100 review finding 1 — exited versus live barrier participation

[CHANGES_REQUESTED](https://github.com/snowch/cuda-python-lab/pull/100#issuecomment-7272646223), reviewed head `ef6641bb8eda766ed7cc046d2704bff077962cae`.
Corrected application revision `f907202a5d7ddc7fae8ab03140299251c592cd67`. Full-suite revision `564d3551a823f765c671011557e5841f22e9aef2` additionally waits for an unrelated existing Stencil visibility assertion; no application payload changes.
Acknowledged in the [PR conversation](https://github.com/snowch/cuda-python-lab/pull/100#issuecomment-7273608418).
Scope: #99 only; #102 remains queued until this PR is accepted. PR98's merged research changes and PR101's open changed paths are isolated from this lesson.

## Technical correction

I directly checked the official archived CUDA 13.2.2 [language guide, thread block synchronization functions](https://docs.nvidia.com/cuda/archive/13.2.2/cuda-programming-guide/05-appendices/cpp-language-extensions.html#thread-block-synchronization-functions): the intrinsic waits until all non-exited threads in the block reach the same call or exit. The archived [PTX ISA 9.2](https://docs.nvidia.com/cuda/archive/13.2.2/parallel-thread-execution/index.html) exit description says, “Barriers exclusively waiting on arrivals from exited threads are always released.” Its barrier description distinguishes non-exited participants. These are language/ISA semantics, not measured behavior of a hypothetical kernel.

The previous submitted teaching incorrectly inferred a separate barrier defect from an exiting lane. The correction explicitly distinguishes three conceptual situations in partial Block 1 (n=7):

| Situation | slot[3] | Lane 3 participation | Reason no defined modeled result is predicted |
|---|---|---|---|
| Valid authored algorithm | fallback -1 or -9 | arrives | none; lane 2 writes out[6] from the fallback |
| Exit before shared write | missing producer | exited | lane 2 lacks its required value; exit alone does not establish invalid barrier |
| Omit write, all arrive | missing producer | arrives | missing required value despite four arrivals |
| Write all slots, conditional common barrier bypass | fallback written | stays live, bypasses call | independent synchronization hazard, not missing data |

The model tracks lane participation (arrives/exited/live-bypass), block data completeness and live nonuniform participation independently. Known slot dependencies remain known even when the block result is withheld. It does not model barrier completion. For full n=8, none of the out-of-range conditions fires. No faulty kernel is produced or executed. The valid kernel, input arrays, launch geometry and restoration/Undo are unchanged.

Learner-facing copy, guided task, notebook introduction and explanation, and generic lesson hardware caption now teach this distinction. The caption is explicitly limited to this authored program. The new two-card conceptual diagram labels the still-live lane and all-written slots, without connectors or execution-order claims. The earlier archive is historical evidence of the reviewed revision, not current semantic guidance.

## Verification

- [Focused tests](focused.log): 3/3, including every lane for n=7/8 and -1/-9, all three conceptual modes, separate data and participation flags, exact textual assertions for exit/live/all-arrive, full-case gate and notebook. [Five fresh real runs](runs.jsonl) and [independent comparison](run-comparison.json): 37/37 integer outputs; exact previous source, PTX and stdout match, with distinct new run IDs, matching launch IDs and 2×4 geometry. No invalid kernel run.
- [Rendered matrix](visual.json) and [visual script](visual.mjs): 320/390/820/1024/1440 × light/dark, root/panel/code/contrast fit, targeted axe zero, actual Chromium 200% zoom both themes, direct touch and valid keyboard steps. Personally inspected [exit phone](screens/exit-390-dark.jpg), [live bypass phone](screens/live-bypass-390-light.jpg), [all-arrive/missing-write tablet](screens/missing-write-820-light.jpg), [200% exit](screens/200-exit-light.jpg) and [200% live example](screens/200-live-dark.jpg). These refresh affected screenshots only; previous valid walkthrough and media evidence remains archived.
- Actual browser notebook exports: [full starter](notebooks/full-starter.ipynb) and [edited partial](notebooks/partial-edited.ipynb). Confirmed exact selected source, corrected prose before predictions, sentinel objective and no executable invalid variant. [Notebook CPU checks](notebook.log) 8/8, 39/39 export validation, 49 authored runtime targets checked using archived valid results. [CPU-only PTX](native.log) 17 kernels plus investigations/compiler lab; not native execution.
- [Historical replay](guide.log), [96 records](guided-runs.jsonl) and [field comparison](guide-comparison.json): all stable fields match the submitted #99 archive. Only record 90 changes action/evidence/reasoning text to correct the technical explanation. Older evidence is unchanged.
- [Offline rerun](offline.json) and [log](offline.log): exact saved edited source/prediction/case/completion/prior run result, actual new valid offline run, restore/Undo and 42 unchanged media hashes. Baseline merged lesson payload 57,521,661 → 57,540,896 bytes (+19,235, including original #99); correction adds 2,789 bytes above prior submitted application; no removed paths.
- [Full npm suite 109/109](npm-test.log) and [real runner suite](runner.log). The initial full run was 108/109: [Stencil pre-mount visibility assertion](npm-test-initial.log) failed before its page mounted; [isolated unchanged recheck](stencil-recheck.log) passed 4/4. The test now waits for the exact same visible element before the existing assertion, and the clean full rerun passed 109/109. No weakened tests; old incorrect conceptual assertion replaced by more specific independent state checks, valid-run and source/restore assertions retained.

## Reproduce

From application revision above, with Chromium 156 and Node 24:

```sh
export PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium
npm test
npm run test:runner
SYNC_EVIDENCE=1 node --test tests/sync-debug.test.mjs
python tests/test_notebooks.py
python scripts/check_native.py --ptx --cpu-only
GUIDE_EVIDENCE=file:///tmp/issue99-review-guide/ node docs/testing/issue-45/run-guides.mjs
node docs/testing/issue-99/review/visual.mjs /tmp/issue99-review-visual /path/to/axe.min.js
node docs/testing/issue-99/offline.mjs /path/to/merged-baseline-dist dist /tmp/issue99-review-offline
```

Limits: no real GPU, Compute Sanitizer, physical touch device, assistive speech, human audio review or independent learner evidence; no M2 release-gate claim. Model configuration recommended by reviewer Sol high (original issue Astra high); actual variant/effort not verifiable here. No silent claim of requested configuration. Independent reviewer owns acceptance and guarded merge.
