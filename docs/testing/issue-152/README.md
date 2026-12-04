# #152 exact simulator diagnosis and bounded lesson qualification

Base c27fe3a995ff20ca8b6aabb20259f3914d557bad, published release
e346e9ae9804c838af6b8c5019086084176e8d4992a5e9c5257dfb08521f10eb.
D [released this bounded final investigation](https://github.com/snowch/cuda-python-lab/issues/152#issuecomment-7426775415)
only after #119 publication acceptance.

## Causal findings, not generic hardware claims

| Historical failure / capability | Direct causal evidence | Result and remaining scope |
|---|---|---|
| Old attention double exp linking | Exact historical program reproduced on unmodified pinned browser assets; real original LLVM lowering calls `__nv_exp`; explicit missing-libdevice guard rejects before PTX/launch. | Keep shifted exponent argument float32 in the bounded source. Original compiler maps expf to approximate ex2; no generic FP64 exp support. |
| Later un-packed attention launch refusal | Historical 48-slot entry and rc failure; direct PTX 32 slots returned correct last-slot sentinel, 33 returned rc1 and unchanged output; candidate run-module guard count > 32 consistent. | Keep packed 30-slot attention, 24-slot KV. Do not change general launch limits. |
| Packed attention zeros / KV four NaNs | Exact baseline worker outputs reproduced; old request int64 divisor bits 1 transported correctly, but PTX signed s64→f64/f32 conversion returned 0. Direct pinned WASM literal control yields raw s64 +1 and -3 correctly, both corresponding s64→f64 conversions zero, s64→f32 +1 zero, s32→f64 -3 correct. Subsequent 2/converted-zero gives Inf. Candidate pinned upstream helper `s2f` reads uninitialized y.s64 instead of input x; source is consistent with direct binary evidence, not claimed byte-identical rebuild. | The supplied host now passes `np.float32(SCALE_DIVISOR)` (literal fixture divisor 1 or 2); no shared compiler/simulator rewrite. Stable recurrence, fixture shape, exact mask/marker policy, independent oracles and tolerance unchanged. Generic s64 conversion remains unsupported. |
| FP16 device arrays | Historical #141 actual unsupported-dtype rejection before launch (raw inventory). | Keep capability absent; no speculative retry or native claim. |
| Warp intrinsics | Historical #145 five valid full-warp probes rejected by supported-function validator (raw inventory). | Keep capability absent; no speculative retry. |

The broader vendor rebuild is not qualified: prior research establishes
candidate source and binary provenance but not a byte-identical reproducible
rebuild. A global conversion rewrite would need verified signed/unsigned full
ranges, rounding modes, precision, and simulator runtime behavior beyond these
lessons. A silent s64→s32 truncation would be incorrect. This patch makes no
such change; it qualifies only these eight frozen scalar fixture programs and
bounded guided/blank/renamed variants. The underlying generic capability remains
explicitly unsupported, not silently fixed. Native hardware, timing,
FlashAttention, cooperative Tensor Core performance and arbitrary kernels are
unverified.

## Independent direct worker evidence

See [worker diagnosis](diagnosis/worker/README.md) and
[raw PTX instruction/slot probes](diagnosis/direct-ptx/README.md). All
historical failing source/PTX/results are preserved with immutable links and
raw hashes. The repaired fixture source differs only at host invocation by
the float32 scalar wrapper. C's independent Python materialized attention
oracle (no recurrence or simulator dependency) confirms all 8 actual worker
results (6 correct, 2 deliberate wrong cases matching their distinct wrong
oracles and rejected against the correct oracle); 66 output components,
exact shape/dtype and marker/all-masked zeros, valid launch/source identity,
unchanged 2e-5 atol and rtol. Worst absolute error 5.960464477539063e-8.
No tolerance weakening.

## Exact application and integration evidence

Application source/test commit 200c7a5539a7820b3c8ba6879ee04b9e1422c8ad.
The built manifest in integrated/release-tested.json identifies this commit.
At successor 411ac132b93e637143f6fe12ed6858093cfd547a only the native notebook
test expected count changes 108→118 for eight added starters/two guided
counterexamples; no production or browser tests changed. The source hash
reconciliation after this change reports precisely that one test path.
Separate local syntax-only check of all 118 exact exports passed before
the isolated dependency venv was installed. The documented requirements
then installed successfully (see native/native-pip-freeze.txt), and the
actual full notebook suite passed 9/9 including the 118 exact exports.
Existing native CPU-only PTX check passed all 17 core kernels and the
investigations/compiler lab. A separate focused explicit-target SM80
compiler probe covers all eight exact attention/KV fixture sources via
four byte-distinct kernel bodies/signatures; four actual PTX entries were
emitted (no GPU launch). Full hosted gate is still required. No native
physical-device claims.

Design review follows AGENTS.md, shared design guide, Frontend Design and
Instructional Design guidance: clear hierarchy and existing shared components,
explicit prediction/comparison and formative feedback, no new controls or
decorative panels. Existing mastery AI workbench, case-specific
prediction/editor/recovery and Console are reused; no duplicate runner or artificial result. Bounded admission
rejects old int64 divisor invocation, changed host, unsupported body, and
unknown case; Python/JSON nonfinite result cannot pass. Float values use the
existing comparison tolerance, attention marker and masked rows require exact
equality/zero. New calculated model challenge retains attention's unseen
weighted average and KV's independent group/payload/capacity answer, separated
from the independent blank CUDA kernel; transient model answer resets while
the actual program prediction persists. Worked local attention model groups
two keys in a tile, scalar program updates one key; wrong numerical results
can differ, so the Console's independent CPU reference is explicit. KV
Larger decode and sizing layouts remain calculated and distinct.

The owner assumes no existing learner compatibility: calculated-only obsolete
model-note IDs are not treated as executable Python case IDs. Current program
case save/restore/recovery and unrelated learner work are preserved. No storage
schema changes, no route or prerequisite change, no new dependencies. Existing
accepted 53 lessons / 24+8+13+4+4 navigation remains.

Local model test 11/11, source catalog/admission check passes. Exact hosted-like
Node22.23.5 / Chrome159.0.8154.6 browser test 5/5 across both test files:
32 genuine AI workbench runs including 12 new attention/KV positive, negative,
blank and distinct-correct cases; exact source and notebook exports, observed
launch identity, actual PTX, full result assessment and restores. 40 actual
responsive journeys (320,390,820,1440 × both themes × five lessons), 118
screenshots including Lesson1 reference, actual model answers, tasks and
Console outcomes; accepted compact keyboard/touch flow, no overflow.
45-route direct isolated offline navigation with five real AI runs and
separate transient/saved note plus two-tab refusal/recovery coverage.
B independently inspected 56 changed-route model/task/challenge/KV-larger
captures, 4 actual Console wrong/correct screenshots, and 4 Lesson1 reference
captures, all widths and themes: no clipping/overlap or substantive UX
findings. Affected 16 layout rows minimum sampled target 55.78 × 44 px,
editor-to-Run gap 10.39 px, Run-to-Console 33–102.73 px. B accepted exact
application commit; C verified the test-count-only successor.
The separate independent C comparison script checks 20 fixtures unchanged
except typed scalar wrapper, all initial scenario calculations/challenge
predicates retained, and 12 integrated new output records with exact source,
PTX, launch, exports and independent oracle.

The first integrated attempt was intentionally interrupted after 7 runs
because crossed review/implementation messages changed two instructional
wording strings and rebuilt. Its partial log and exact source identity are
retained separately, not counted/pass evidence. The complete rerun was against
the final frozen clean application source above. Full required hosted CI,
independent exact-head review, guarded merge and actual public/offline upgrade
remain mandatory. Do not infer production publication from this local evidence.

## Reproduction

With repository dependencies installed, run the existing
`node --test docs/curriculum-expansion/ai-kernel-batch-6/model.test.mjs`,
`npm run build`, then
`CUDA153_EVIDENCE=/new/writable/directory PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/path/to/chrome node --test --test-concurrency=1 tests/ai-integration.test.mjs tests/ai-layout-offline.test.mjs`.
Use exact pinned application source or a new candidate with its own manifest.
The script paths and raw evidence are from the original environment; use fresh
output directories so historical unique run IDs and files are never overwritten.
For technical/compare.mjs's independent source comparison, materialize only
the relevant exact baseline source under its original scratch base/ directory
from the named commit, and adapt path constants if needed. See nested worker
and direct-PTX reproduction notes. All archive files are SHA256 indexed.

Standalone calculated component test 1/1 passed at the test-only successor; initial output directory EEXIST and corrected retry retained separately. This is not a simulator run.
