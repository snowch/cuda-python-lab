# Existing standalone calculated model component test

The production integrated browser tests are the authority for actual
workbench and UX acceptance. This additional bounded test verifies the
historical opt-in standalone component harness after promoting the two
routes (it mounts calculated models only, never a Python runner). The
old optional reference-disclosure assertions are replaced by explicit
retained model-answer/check/reset checks; actual complete source and
Run are verified in the integrated workbench.

Hosted-equivalent Node22.23.5 / Chromium159.0.8154.6:
`E149_UI=/new/path PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/path/chrome node --test docs/curriculum-expansion/ai-kernel-batch-6/model-ui.test.mjs`.
The first invocation incorrectly pre-created the output directory (EEXIST
before browser launch). Retry with a fresh nonexisting path passed 1/1,
all model widths/themes and geometry, raw captures retained. No execution
or additional native claim.
