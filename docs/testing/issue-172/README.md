# #172 — Five-part course navigation evidence

## Scope and provenance

- Base / verified previous published release: 9c3c566d47cd187d25f0a7cc9936da4d8661ffc0, release 73a90fbe9e24f78d60de0d48fad2310deaa8c8e27af9c12406613b7b48c8ef29. Actual 249 root/immutable payload pairs verified for length and SHA-256 (58,231,384 bytes); manifests identical. See cuda172-prior.log.
- Candidate product and actual warm replay: c1848a8799be40873c19ec61b17fea2eed6ad8cd. d68e1b4 changes only the zoom test sequence so it waits for the native details toggle before focusing. Neither changes lesson/runtime data or storage schema.
- B audit: #119 comment 7416135737. Five part titles/order and 24/8/13/4/4 counts; exact 53 route slugs; 108 backward prerequisite references. Production navigation structure validates combined catalogue. Warm replay compares all 53 prior/current lesson objects and exact starters.json.
- Chromium 156.0.8078.79 headless. Actual viewport pages at 320/390/820/1440 x 900, both themes. Keyboard, touch, focus/Escape, root overflow and sampled 44px navigation targets exercised. 200% CSS zoom emulation, not physical/browser-native zoom or real assistive technology.

## Screenshots and findings

`before-390-*.jpg`, `before-820-*.jpg` are actual verified prior release screenshots, served from the downloaded byte-checked package. `outline-{320,390,820,1440}-{light,dark}.jpg` and `drawer-*.jpg` show the current outline and actual keyboard focus after the part jump. `zoom-*.jpg` shows 200% emulated CSS zoom and keyboard focus.

Inspected before/after phone and tablet captures, plus current 320px and drawer captures: previous button wall and obsolete active counts replaced with five ordered links; first action is visible on phone and no diagram blocks contents. Tablet shows all five parts and starts the full numbered contents in the first viewport. Compact rows maintain readable labels, wrapping and target height; no overlap or root overflow. The existing CPU/GPU figure remains in a reachable optional disclosure below the contents. Shared header and lesson teaching layout are unchanged. Used the existing course design guide and direct progression/UX review; no separate frontend/instructional skill was available in this environment.

## Learner state and runtime

`published-to-candidate-upgrade.json`, `prior-notebook.ipynb` and `updated-notebook.ipynb` plus `upgrade-*.jpg`: actual browser downloads prior released assets, edits selected mastery case WIDTH=32, predicts, saves Jetson case/note and reading completion, goes offline, reconnects, downloads candidate, restarts, verifies state and exact exported notebook, then visits **all 53 lesson routes offline**. The test checks complete lesson objects and starters bytes against actual prior release. No runner/compiler/model or storage-schema changes. No physical GPU or learner-efficacy claim.

## Test mapping and reproduction

- Old eight jump selectors -> five part links. Topic section IDs and every lesson link retained; keyboard focus now lands on the part heading and tests still select each intended topic/lesson. Existing section-N outline targets retained for old bookmarks; added descriptive stable part IDs.
- Existing Start the first lab -> Start learning, with new tests for first incomplete incl gaps and persisted all-complete Review contents. Optional prior diagram still checked by opening disclosure. Shared-style expected drawer columns change to two on wide screens, one on phone.
- All existing runtime, case, geometry, state, offline and model assertions retained. New full-regression tests/course-navigation.test.mjs validates exact identities, part counts, prerequisites, heading IDs, target heights, focus/touch/keyboard, history and boundary next/previous, 200% CSS zoom.
- npm test and npm run test:runner retain existing suite and runner checks; full hosted exact-head CI required independently. Warm evidence: `CUDA172_PUBLISHED_DIST=<verified prior directory> CUDA172_EVIDENCE=<output> node --test tests/course-navigation-upgrade-evidence.mjs`; before captures use tests/course-navigation-before-evidence.mjs.
- Additional actual first-value smoke (cuda172-first-value.log): Start learning launched the real runner, 42.0 starter and 73.0 edited output; current work unchanged by progress navigation. Existing browser layout assertions retain all 13 topic groups and now also assert the five containing parts; focused route/layout regression passed (cuda172-browser-location.log).
- No #152 work, no native qualification changes, no merger by implementation.

### Regression-discovered mobile spacing correction

The full local run found a genuine 320px cooperative cold-entry budget failure: task top 2216.55px versus the unchanged 2200px limit, after adding the second breadcrumb level. The sole product correction is narrow-screen breadcrumb gap and navigation bottom spacing (no change to 44px target height or lesson/task markup). Actual original unmodified cooperative regression passes all eight journeys on a separate fresh build of the candidate source plus this CSS correction, and the full three navigation regression tests and existing focused browser-location test pass. See `mobile-spacing-correction/{cuda172-coop-layout,cuda172-coop-fixed,cuda172-nav-corrected,cuda172-browser-location-corrected}.log`; corrected screenshots are in that directory. Inspected corrected phone outline and drawer: no overlap, targets remain intact, action still prominent. Also directly traversed both breadcrumb links for each of the 13 topics on phone, verified focus to the intended part and old section-N topic heading, and measured all 58 drawer links ≥44px (`cuda172-breadcrumb.log`, prior to spacing-only correction). No change to the cold-entry acceptance threshold.

### Hosted Node 22 file-budget correction

Exact PR run 47381054949 completed with native-mlir success and 216 passed, zero assertion failures, two file-level cancellations at exactly 180,000ms (distributed matrix and learner-work). Local Node 24 full run positively exercised both long files (distributed matrix alone 224.2s; learner-work complete). Node 22's command-line timeout is applied at file level, not just individual subtests, so the explicit distributed test's own longer timeout could not prevent cancellation. The scope is a separate sequential `npm run test:long` invocation for precisely these two files at a 420s file bound; the other 59 retain 180s, the existing 45-minute hosted job deadline and the existing per-test/child bounds are unchanged. Compared sorted test file inventories before/after: 61 distinct declared files exactly unchanged. No skips, retries, removed assertions, product changes or broader runner redesign. See ci-file-budgets/hosted-timeouts.log; full exact CI required again.
