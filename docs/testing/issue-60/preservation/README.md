# Offline prediction preservation review

[Independent review of c38d24c](https://github.com/snowch/cuda-python-lab/pull/61#issuecomment-7248266636) · [Issue #60](https://github.com/snowch/cuda-python-lab/issues/60)

The first CI attempt failed at the existing `tests/lifecycle.test.mjs:70` assertion immediately after an offline reload. The expected value was “Saved before flight” and the observed value was empty. A retry passed. The original test filled the field, changed connectivity and requested Playwright reload without waiting for the asynchronous storage transaction. [CI attempt 1](https://github.com/snowch/cuda-python-lab/actions/runs/46204657479/attempts/1) · [CI attempt 2](https://github.com/snowch/cuda-python-lab/actions/runs/46204657479/attempts/2)

## Reproduction in the CI browser

I installed Chromium using the checkout's Playwright lockfile with `npx playwright-core install chromium --no-shell`. The resulting browser reports **159.0.8154.6**, matching both CI attempts. The diagnostic serves the complete built releases from merged #57 (`0fe3126a994580be3a40bb035face9df106cf95b`) and the reviewed PR #61 head (`c38d24c5aff283c7f27b3d7a06a09ced498336f5`). It installs each offline copy and uses three isolated contexts per build.

The diagnostic records UI save status, prediction value, localStorage mirror revision and value after input and before unload. It records the unload event's defaultPrevented flag, sticky user activation, and browser dialog opening and closing decisions via Chromium DevTools events. It reads IndexedDB's committed revision and value after the document is available.

| Experiment | Merged #57 | Reviewed PR #61 |
| --- | --- | --- |
| Original immediate fill and reload | Note survived in the measured runs. | Note survived in the measured runs. |
| Hold an IndexedDB write transaction, fill a new note, then call Playwright `page.reload()` | Pending note had no confirmed revision. The unload guard raised a dialog, which automation accepted. The earlier confirmed note reopened. | Same result. |
| Hold a transaction, fill a new note, invoke the document's reload and dismiss its warning | Pending note remained visible after cancellation. When the lock was released, the transaction committed. Offline reload reopened the newly confirmed note. | Same result. |

The controlled reproduction demonstrates how the old test can abandon an unconfirmed update despite the application's warning. Both builds raised the guard. Accepting a real browser unload warning deliberately permits navigation away from pending work. Cancelling it keeps the pending note in the open document. The diagnostic releases the lock, waits for the durable save and checks the exact committed value in IndexedDB after offline reload.

The first instrumented natural run raised and automatically accepted the warning on both builds. In the final natural run, merged #57 had confirmed the save by unload and raised no dialog. PR #61 still reported “Saving learner work”, the browser accepted the warning, and the note happened to commit before navigation. In both controlled pending runs, the committed revision remained 1 after accepting the dialog and advanced to 2 after dismissing it and releasing the lock. The first diagnostic registered an additional observer from the earlier input in the forced cases. The final diagnostic records only the latest observer. The browser dialog and database results agree between runs.

This establishes a shared timing-sensitive test path and explains a reproducible mechanism for the original failure. The original CI attempt did not capture the dialog or transaction state, so its exact sequence remains unknown. No confirmed prediction was lost in these measured scenarios.

[Diagnostic browser events and committed values](diagnostic.json) · [First instrumented run](diagnostic-first.json) · [Reproduction script](diagnose.mjs)

## Test-only correction

- The existing lifecycle test now waits for the existing “Learner work saved” signal before the offline reload. It preserves the exact expected value and all subsequent assertions about offline navigation, two-tab update, restart and removal.
- A separate deterministic regression holds the write transaction open. It confirms that an actual beforeunload dialog is raised for pending work, dismisses it, checks the pending field and the unchanged earlier mirror, then releases the lock. It waits for save confirmation and verifies the exact new value after reload.
- The pre-existing transaction-lock helper moved unchanged to the shared browser test support so existing concurrency tests and the new diagnostic use the same mechanism.

All edits outside this evidence directory are tests or test support. The application, persistence implementation and the transfer teaching changes are identical to the reviewed head. The combined lifecycle and learner-work suite passed all 19 tests in Chromium 159.0.8154.6 (Playwright 1.65.1, Node 24.22.3).

[Lifecycle regression](../../../../tests/lifecycle.test.mjs) · [Transaction helper](../../../../tests/browser-support.mjs) · [Targeted test log](targeted.txt) · [PR checks](https://github.com/snowch/cuda-python-lab/pull/61/checks)

## Reproduce

Build the two commits in separate checkouts using their lockfiles. The diagnostic intentionally creates pending demo notes in isolated browser contexts and makes one forced reload in each to demonstrate the automation behavior.

```sh
npm ci
npx playwright-core install chromium --no-shell
node docs/testing/issue-60/preservation/diagnose.mjs /path/to/merged-57/dist /path/to/reviewed-61/dist /tmp/preservation
node --test --test-concurrency=1 --test-timeout=180000 tests/lifecycle.test.mjs tests/learner-work.test.mjs
```

The diagnostic uses the actual CI-pinned Chromium version. It does not establish all browser failure modes or physical-device behavior. No additional simulator or native performance claims are made. The prior transfer runs, rendered evidence and recording parity remain linked in the [teaching review](../review/README.md).
