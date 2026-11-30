# #104 review finding 2 — deterministic real browser downloads

Reviewed exact head `e180fc7e09e267268950c1e73730146afe525cf7`, [D finding](https://github.com/snowch/cuda-python-lab/pull/113#issuecomment-7286132632), [failed exact-head job](https://github.com/snowch/cuda-python-lab/actions/runs/46469211121/job/142026192716). Corrected test commit `794809c03d38c062706f7a55e32b1900ac6db707`. This is a test isolation change only, no production code, workflow, notebook headings, source or runner changes; finding 1 remains corrected.

## Diagnosis, not a timeout workaround

CI used Chromium 159.0.8154.6. The failed subtest timed out on its eleventh actual download: source(1), notebook(2), preview source(3), regrouped source(4), notebook(5), preview source(6), insufficient source(7), notebook(8), undo source(9), notebook(10), restored source(11). See [exact failed CI excerpt](ci-failure.log). Native CI succeeded; runner/build steps after npm test were skipped.

Installed the exact Playwright browser (159.0.8154.6) using the repository's pinned Playwright 1.65.1. The unchanged original expanded inspector test **passed locally once** on that exact browser ([log](prior-exact-browser.log)); this is not proof the CI failure was transient or fixed. Then isolated download behavior:

- In the actual previously reviewed built app, no edits or restore at all; sequential trusted clicks alternating Export .py and Download notebook. The first ten actual downloads returned valid byte files, the eleventh emitted no download event within four seconds even though the trusted button and generated anchor both recorded active user activation. Fresh browser context: seven more successful downloads. [Probe](app-download-probe.mjs), [raw log](app-download-probe-159.log).
- On a minimal independent local page (no course code, editor, restore, service worker or notebook), both the JS-created blob anchor and a directly clicked ordinary download link emit ten actual downloads, then no eleventh event despite trusted/active link click. [Probe](minimal-download-probe.mjs), [159 raw log](minimal-download-probe-159.log). Debian Chromium 156.0.8078.79 shows the same limit in that rapid minimal sequence ([raw log](minimal-download-probe-156.log)). Thus not a restored-source-specific failure or proven new version-only behavior. These observations establish rapid browser download gating in the tested contexts, not the internal implementation or a headed permission dialog. A real learner making unusually many rapid exports may encounter browser restrictions; we did not change or disable any browser permissions or claim headed behavior.

## Correction

Split the original combined test into two independent actual browser journeys (each creates its own browser/context with default permissions), without weakening any source, notebook, heading, exact-source/case, later authored-cell, preview, guard, undo, restore, arbitrary edits, notes or reload assertions. Source journey retains all nine actual .py downloads and model checks. Notebook journey retains all seven actual notebook downloads and additionally asserts two preview downloads retain the *unapplied* previous source/heading, for nine in total. Both replay actual control actions on the built application. No mock, artificial download permission, timeout increase, retries in tests, or forced downloads. The rest of the course remains identical.

Three separate runs of the corrected inspector tests on exact 159.0.8154.6: 4/4 each. Each saved nine actual .ipynb files (27 total). All nine corresponding files are byte-identical across the three runs; source and both headings checked in test. [First run's files](downloads/), [source and notebook hashes for all states](download-parity.log), [run 1](targeted-1.log), [run 2](targeted-2.log), [run 3](targeted-3.log). Personally inspected the actual [phone screenshot](downloads/unseen-current-page.jpg) at 390 CSS px with the current 1×1 prediction and earlier saved notes; no browser layout changes. Previous verified notebook metadata, source model, actual simulator runs and full visual/offline acceptance remain unchanged and attributable to their original app commit. [Payload comparison](release-comparison.json): only generated index identity changed vs prior tested notebook revision; all other 160 files byte-identical. No new visual matrix or physical GPU/native debugging claim.

Model recommended Sol High for correction; actual variant/effort is not independently verifiable. No self-approval or merge.

## Final local verification

- [Full exact-browser regression](full.log): **113/113 passed**, Chromium 159.0.8154.6, no failures/skips/cancellations. Both independent export tests passed in the complete suite and real functional runner tests passed. The browser was the repository-pinned CI executable, not the system Chromium.
- [Native notebook checker](native-notebook.log): 8/8, 36/36 exports, [CPU PTX](ptx.log) checks 17 course kernels and native labs. Test-only correction does not alter the application or native execution; no separate local broad runner rerun claimed, exact-head CI includes that step.
- [Earlier full app acceptance](../README.md) and [review finding 1 notebook correction](../notebook-review/README.md) remain valid within their stated tested commit boundaries.

Reproduce:
```sh
npx playwright-core install chromium --no-shell
unset PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH  # use the exact installed CI browser
npm run build
node docs/testing/issue-104/ci-download/app-download-probe.mjs
node docs/testing/issue-104/ci-download/minimal-download-probe.mjs
for i in 1 2 3; do
  CUDA104_NOTEBOOK_EVIDENCE="/tmp/issue104-ci-$i" node --test --test-timeout=180000 tests/inspector.test.mjs
done
python docs/testing/issue-104/ci-download/compare-downloads.py /tmp/issue104-ci-{1,2,3}
npm test
python tests/test_notebooks.py
python scripts/check_native.py --ptx --cpu-only
```
