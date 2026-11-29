# Execution evidence for issue #59

I ran the supplied probe on the detached PR #63 head `ab421b84dfcf7d7e25cbe6c63208fb1aa7d23ece` on 29 November 2026. Node was v24.22.3 on Linux x86_64. The compressed and decompressed SHA-256 values for both vendor assets match the pinned values in the research report. [Research handoff](https://github.com/snowch/cuda-python-lab/pull/63#issuecomment-7259247196) · [Source, versions and hashes](environment.log)

The CPU oracle, asset inspection and full direct ABI probe each exited 0. The probe completed five cases, two fresh repetitions per case and two launches per repetition. All 20 launches returned 0 and matched their expected arrays. The raw log says that GPGPU-Sim performed functional simulation. It also contains configuration and initialization text. The host elapsed times in the launch records measure the Node process. This run supplies functional output evidence and leaves GPU timing, cache traffic and hardware performance unmeasured. The conditional browser fallback was unnecessary. [Exit statuses](exit-status.log) · [Oracle](oracle.json) · [Inspection](inspect.json) · [Raw stdout](probe.jsonl) · [Raw stderr](probe.stderr)

```sh
git rev-parse HEAD
node --version
sha256sum docs/research/browser-performance/probe.mjs vendor/gpgpu-sim.js.gz vendor/gpgpu-sim.wasm.gz
gzip -dc vendor/gpgpu-sim.js.gz | sha256sum
gzip -dc vendor/gpgpu-sim.wasm.gz | sha256sum
node docs/research/browser-performance/probe.mjs --oracle-only > oracle.json 2> oracle.stderr
node docs/research/browser-performance/probe.mjs --inspect-only > inspect.json 2> inspect.stderr
node docs/research/browser-performance/probe.mjs > probe.jsonl 2> probe.stderr
```
