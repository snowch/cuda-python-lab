# #105 bounded execution handoff (A execution only)

Tested detached accepted application commit `997209c3b98ceb509c6e8ef1f30fb6289f92be49`, release `a6e3d3c2721d3a57c7ca084f0e484ca3b3a66e559b9dbc094f3560593a716e01`. Node 24.22.3, Python 3.12.14, Chromium 156.0.8078.79 on Debian. Actual npm ci and npm run build; locally served dist on 127.0.0.1:8105. Raw release manifest retained. No production or B branch changes.

The targeted script (original local paths retained) exercised fresh 390/light and 820/dark routes with actual browser worker executions. Its JSON includes exact source, SHA-256, run ID, launch reports, stdout and PTX; screenshots and notebook downloads are retained. The existing #58 collector supports sync-debug but not the other three targeted slugs; ran it for sync-debug at both widths and both themes. The fixture JSON and logs are retained, not represented as new full audit coverage.

| Journey | Actual targeted result (both configurations) |
| --- | --- |
| First value | Fresh page, worked step, edited source stores 73: stdout `out = [73.0]`. |
| Vector add | 2×2 and 1×4: [11,22,33]; 1×2: [11,22,0]; source prepare/undo recorded. |
| Grid stride | Selected index 7, block-width stride 4 multiply gives 16 at index 7; Count visits gives 2. Actual notebook exported. |
| Sync debugging | Full [1,2,3,0,5,6,7,4]; partial [1,2,3,0,5,6,-1]; changed fallback [1,2,3,0,5,6,-9]. Actual notebook exported. |

**T04 confirmed**, both configurations: browser prompt asks the visit-counter result at out[7] for 35 elements, 2 blocks × 4 threads and stride 4. The first notebook markdown instead asks starter-case Block 0, Thread 3 with 16 total threads. Actual exported code matches executed Count visits source (SHA-256 cf1b6f057d8caecee50c2c5ac29dfa1ee6f25717f9b7715d905032c55457a53a; case stride-16); this is a prompt/case-description mismatch, not a source mismatch. See records named notebook-T04, downloaded notebooks, and prediction screenshots.

Scope is bounded, not a new complete matrix or independent review. Reuse the accepted evidence archives in [PR100](https://github.com/snowch/cuda-python-lab/pull/100), [PR for #102](https://github.com/snowch/cuda-python-lab/issues/102) and [PR111, #103 timeline](https://github.com/snowch/cuda-python-lab/pull/111) for opposite-theme and timeline/Perfetto evidence; no new timeline run or import claimed. B reconciles findings and acceptance coverage on its existing PR108.
