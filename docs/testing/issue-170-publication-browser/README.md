# #170 / #167 final publication browser evidence

Run A-20261204T155423Z (4 December 2026 UTC), fresh separate Cloud host.
Scope: outstanding browser checks only; D previously accepted the 249 current
and 237 retained-prior asset manifests. No repeat standalone asset audit.

* PR #171 approved head: `e4728c62f568ed71a89027ee3dceac2625efdab6`
* Actual deployed merge: `9c3c566d47cd187d25f0a7cc9936da4d8661ffc0`
* Public origin: https://snowch.github.io/cuda-python-lab/
* Current release: `73a90fbe9e24f78d60de0d48fad2310deaa8c8e27af9c12406613b7b48c8ef29`
* Retained prior: `287952ef59a8b91baac3eb41f8f8df556d9871892b70bc2bb7716bec678aa81a`; commit `11528b67aa4b6571e679f76766fd6304147b0b32`.

## Indexed evidence

| Check | Raw evidence | Outcome |
| --- | --- | --- |
| Actual Chromium 156.0.8078.79 via Playwright, direct public navigation | [script](live.mjs), [stdout/stderr](live.log), [exit](live.exit), [JSONL route and HTTP ledger](live-events.jsonl) | 53 unique exact lesson URLs, matching visible H1 and release on every route; runner or model present; zero page errors/request failures; exit 0 |
| Fetch immutable published release bytes for controlled replay | [script](stage.py), [raw log](stage.log), [exit](stage.exit), [prior manifest](prior-release.json), [current manifest](current-release.json) | 488 successful HTTP 200 reads (237 + 249 assets plus two manifests); these bytes enable browser offline download, not a new independent asset audit. Initial Python requests module unavailable ([log](stage-initial.log), [exit](stage-initial.exit)); standard-library urllib recovery exit 0 |
| Actual common published service worker identity | [deployed worker](sw.js), [prior worker source](prior-worker-source.js), [prior validator](prior-release-contract.mjs), [prior range support](prior-media-range.mjs), [assembly comparison](worker-identity.log), [exit](worker-identity.exit) | Prior and current source assembly both byte-identical to deployed sw.js, exit 0 |
| Controlled actual retained-prior → actual current offline upgrade | [script](warm.mjs), [stdout/stderr](warm.log), [exit](warm.exit), [JSONL server/route ledger](warm-events.jsonl), [result](warm-result.json) | 49→53, real browser downloads and checks both releases, prior offline reload, explicit update/download/restart, current offline reload and all 53 exact routes, exit 0. No page errors or server 404; expected failed requests while deliberately offline are retained. |
| Learner work and notebook | [prior exact downloaded notebook](prior-notebook.ipynb), [current exact downloaded notebook](current-notebook.ipynb), [script assertions](warm.mjs), [result](warm-result.json) | First-value prediction, non-default mastery case, edited WIDTH=32 program, mastery prediction, Jetson selected model case/explanation and completion preserved; downloaded raw .ipynb bytes identical (SHA256 e93395cbe5cfd5856d2a846a0b5f64730d315505097992b530eb31a436afd6c1). |
| Host | [preflight observations](environment-before.log), [postflight raw checks](environment-after.log) | Healthy and network-capable, 29 GiB remaining after replay, 16 GiB available RAM, 82 threads and 9 zombies after two browser launches; not exhausted. |
| Integrity | [SHA256SUMS](SHA256SUMS) | SHA-256 of each evidence file. |

Screenshots: actual live [outline phone 390](live-outline-390.jpg),
[tablet 820](live-outline-820.jpg), [first lesson](live-first-value.jpg),
[last distributed lesson](live-distributed-scaling.jpg); controlled
[prior saved](warm-prior-ready.jpg), [prior offline](warm-prior-offline.jpg),
[prior Jetson](warm-prior-note.jpg), [update available](warm-available.jpg),
[verified update pending](warm-pending.jpg), [retained draft WIDTH=32](warm-current-draft.jpg),
[current Jetson](warm-current-note.jpg), [last route offline](warm-final-offline-route.jpg).
Personally inspected first/last online lesson and prior-ready, pending,
current draft, current Jetson and final offline route images. The Jetson screenshot
shows the page opening, not the saved note itself; the script asserts its value.

## Method and limits

Live test uses public HTTPS directly (no routing override), opening each
catalog drawer href in the actual browser. The controlled test uses a loopback
same-origin HTTP server under the production path, not a live deployment change:
all pinned release assets were fetched from the actual public retained/current
release URLs; the real deployed service worker is used throughout. Root index and
manifest change atomically from prior to current during the test while immutable
pinned paths stay available. No mocked browser APIs, learner storage injection,
or synthetic release; only the code-runner introductory preference is set to
avoid the unrelated walkthrough. UI actions save the learner state; browser
network is disabled using Playwright for reload and traversal. Lesson navigation
uses URL hashes (the actual app route mechanism). The current release ID is
asserted per route. The exact notebook files are actual browser downloads.
Scripts use the environment's installed Playwright at the absolute path;
stage.py writes /workspace/publication-replay; run from this evidence directory.
Copy the actual public sw.js into this directory before replay if not archived.

Model/effort variant not verifiable. No claims of native GPU, human accessibility
or independent D acceptance. No production source change, PR approval, merge, or
issue closure. D owns the remaining publication acceptance before #172 starts.
