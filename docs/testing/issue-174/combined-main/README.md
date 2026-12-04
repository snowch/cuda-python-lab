# PR175 — D-requested combined integration verification

Source tested: merge commit
`51a6cb9f13add0ee93fd2c70fd5adb553e9b2092`, merging accepted main
`608ee5a7ae87226a2635d59684f8c49f8976f966` (#172/PR173) with the
previous compact header candidate. No conflict, no application source
correction required. Screenshots/logs are from this source; the following
commit adds evidence only. Browser: actual Chromium 156.0.8078.79.

## Focused combined regression

All passed:
- local build (53 lesson routes, five parts);
- runner unit + actual Chromium transition test: 17/17; initial, actual
  startup, execution and local program error (green availability retained),
  route change, release and cancellation, accessible state, reduced motion,
  responsive layout and focus restoration, true user controls;
- course-navigation suite: 3/3, 53 routes, canonical hierarchy, drawer focus,
  progress, responsive layout and reflow;
- browser course-location regression: 1/1, breadcrumbs, 53 drawer links,
  focus restoration, navigation across routes;
- cooperative cold-entry compact-flow regression: 1/1, unchanged actual
  <=2200 CSS px task bound checked in both themes at 320/390px;
- manual startup lifecycle focused regression: 1/1, actual run and local
  results and memory lifecycle preserved across navigation/reload;
- actual corrupted-offline-byte recovery: 1/1, resumable pause, verified
  download and green saved badge after real offline reload.

Commands use PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium. The
individual node --test logs identify tests and results. Old head
98b36a40936717a7d2fd82f39082878073d4747b already passed full required [CI run
47389831855](https://github.com/snowch/cuda-python-lab/actions/runs/47389831855),
including npm test, test:runner, build, native notebook/PTX CPU checks. Old
local full suite was deliberately stopped after 146 logged passes and no
recorded failures when the new base required integration; do not claim full
local success. New-head required CI remains mandatory.

## Combined geometry and actual browser zoom

`combined-focus.json` contains ten real browser journeys at 320, 360 and
390 CSS px (both themes) and at actual native Chromium zoom 200% with
physical widths 780 and 1440 (390 and 720 effective CSS px, DPR 2,
both themes). Header labels stable, targets ≥48 CSS px, badges neutral on
cold entry, no overlap or scroll overflow; current breadcrumb, all five
part jump targets, 53 drawer routes, keyboard jump focus and Escape focus
restoration all verified. `css-px-*.png` show cold header and focused drawer;
`truezoom-actual-*.png` and `truezoom-drawer-*.png` are physical CDP captures
from genuine browser zoom. Runner-test after-* captures show ready badge at
320/360/390/820/1440 in both themes.

The repository's unchanged <=2200 CSS px task gate belongs to
`mastery-cooperative-layout.test.mjs` (reported above) rather than the
longer first-value worked-example route. For first-value, directly compared
the cold-entry task, guided heading and Run positions against a separately
built exact accepted-main checkout. The candidate moves all three offsets
up by 10.359 CSS px at 320/360/390, 10.352 CSS px at native 200%/390,
and 1.352 CSS px at native 200%/720, never further down. Actual measurements
are in the JSON; no regressed first-value geometry and no new arbitrary
threshold asserted.

Reviewed actual screenshots of combined 360 dark header, 320 dark drawer,
true 200% dark focused drawer and header. No physical screen-reader/device
or GPU verification claim. Reuse old-head actual infrastructure-failure
evidence and add fresh current-head full CI (including that regression).
No independent approval, merge or published Pages claim.
