# PR163 CI correction

Prior reviewed source/evidence head `6b351d6de2f320d81a38afcbb395e276037581f1`:
[required CI run 47215422911](https://github.com/snowch/cuda-python-lab/actions/runs/47215422911)
passed native-mlir and 206/207 npm tests. Only test 29 failed, before the offline
route loop: ReferenceError inferenceLessons is not defined. The new catalog was
included in the all-routes literal but not imported in the pre-existing advanced
offline regression. See the [actual CI excerpt](ci-failure-excerpt.log).

**Correction:** add missing inferenceLessons import; exactly one test-line
change, no assertion, timeout, route coverage, product or runtime change. Local
source `9c57afa98f0cf2c0638d0cba8c28087dd1b0158f`, tree
`eb605ca00bc52f16a050f92e4e4f35361b8f8219`. Clean build passed. The single
affected offline test ran actual Chromium 159.0.8154.6 and passed, all 45 unique
routes with two actual GPGPU-Sim runs and saved completion/notes. [Raw log](offline-test.log)
and [ledger](offline.json). Personally inspected both actual 390px screenshots
showing durable completion, including graph next navigation to quantisation.
All non-index release assets match prior clean reviewed production source;
index matches after release metadata substitution. No unaffected tests repeated
locally; final required CI runs all checks. Evidence-only follow-up commit.
