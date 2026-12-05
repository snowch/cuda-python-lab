# Raw direct PTX functional simulation — instruction and ABI isolation

Accepted course baseline c27fe3a995ff20ca8b6aabb20259f3914d557bad.
The exact raw simulator gzip payloads were checked against the build pins and
its WASM hash also matched the verified public release
e346e9ae9804c838af6b8c5019086084176e8d4992a5e9c5257dfb08521f10eb.
Both scripts invoke the original vendor JS factory and WASM device ABI directly
in Node 24.22.3; `compatiblePtx` is the actual published course adapter. The
tiny PTX kernels do not use the Python compiler or host scalar packet except for
the output-buffer address. No native GPU or performance claim.

The raw JSONL logs record the **failed numerical oracle** explicitly; exit 0
means that the diagnostic harness completed, not that the instruction passed.

- fp64-basic: signed s64 literal 1 passed to cvt.rn.f64.s64 yields 0;
  independent f64 literal 2 is preserved; division 2/0 gives Infinity and
  propagates through later conversions/instructions. Actual
  [0,2,Infinity,Infinity,Infinity,2] vs [1,2,2,2,4,1].
- signed-controls: same literal 1 and -3 written as raw s64 are correct. The
  s64->f64 conversions both produce 0, s64->f32(+1) also produces 0;
  s32->f64(-3) is correct. Actual [1,0,0,-3,0,-3] vs
  [1,1,1,-3,-3,-3]. This isolates the conversion instruction itself: no
  kernel compiler, dynamic host scalar typing, score algorithm, memory
  layout/stride, or exponent implementation is involved.
- abi-32-slots: 32 64-bit PTX argument slots succeeds, readback last slot 31.
- abi-33-slots: 33 slots returns rc1, sentinel remains unchanged. The
  historical un-packed 48-slot attention PTX could not launch; the accepted
  packed source uses 30 slots (KV 24) within this observed boundary.

The candidate source provenance documented in
docs/research/wasm-debugger/README.md and docs/research/browser-performance/README.md
is consistent, not a proven byte-identical rebuild. At the candidate's pinned
upstream distribution commit 4195dd4f229cbf03f4f38c49139ae94d01d23f03,
[instructions.cc s2f](https://github.com/accel-sim/gpgpu-sim_distribution/blob/4195dd4f229cbf03f4f38c49139ae94d01d23f03/src/cuda-sim/instructions.cc#L2607-L2676)
uses a separate ptx_reg_t y and accesses y.s64 in the 64-bit-input branch
without populating it from x. This is source-consistent with the observed
conversion result, while direct pinned binary execution establishes the
behavior independently. The candidate device API
[run-module.cc](https://github.com/snowch/cuda-sim-wasm/blob/49e8f59dbfbf6fe35635fcfa6379d2a13b67da7f/workbench/run-module.cc#L34-L50)
rejects count > 32, consistent with the directly measured boundary.
Source was read, not changed or rebuilt. The full generic instruction
implementation remains unqualified; do not silently reduce s64 inputs to s32
or claim arbitrary signed/unsigned integer-to-floating conversion support.

Reproduce in a separate writable scratch directory by running
`node probe-ptx.mjs` and `node probe-signed-controls.mjs` after obtaining
the exact source checkout and manifest-verified public release asset directory.
These exact archived execution scripts use original absolute workspace paths;
adapt only the two path constants to a fresh environment, keeping hashes and
kernel/packet code unchanged. They retain authored/adapted PTX and raw simulator
logs. Use a bounded timeout and do not overwrite these original run records.
