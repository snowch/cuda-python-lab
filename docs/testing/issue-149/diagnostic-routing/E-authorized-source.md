## CAPABILITY_DECISION_REQUESTED — E / #149 / PR151 (not READY_FOR_REVIEW)

Exact unchanged draft head `227ef2a901552a63580f2fed38810c3b139ec9c8`, pinned accepted base `88ebaab922a25855b9d1aced87ceb20f3ebd17f8`. Reconciled [A's actual compact continuation](https://github.com/snowch/cuda-python-lab/pull/151#issuecomment-7362787514) and directly read [immutable actual source and JSONL/PTX](https://github.com/snowch/cuda-python-lab/tree/3461bc2852d6aec802ea172f90f5c2204c6c4b4b/docs/testing/issue-149/compact-continuation/actual-runs). Run 830f9417-bd5b-411b-af2d-049c8e78042c matches source SHA256 14e49314f40d84c78580726e90b2e5032a7b766c12d76e8f7c6124a2753f9250, actual 1x8 launch, 30 entry parameters and two ex2.approx.f32. Both rows returned zeros instead of sentinel -9999; valid row fails even marker. I independently computed weights exp(-3), exp(-2), 1, sum 1.1851223516044767 and FP32 output [7.291158676147461,4.032593250274658,1]. Second row is correctly masked, but does not prove valid computation. 9/9 actual model tests and build passed per A; eight unchanged historical MMA/GEMM actual runs retained. Eleven unattempted, no UI/native run. [Exact-head ordinary CI](https://github.com/snowch/cuda-python-lab/actions/runs/46992383815) completed success, not staged acceptance.

Source/PTX inspection: guard uses dynamic m/w; causal branch compares loop index to loaded int32 POS; nested loops use local depot slots; denominator update uses exp2 lowering and f64 arithmetic. Final marker store is conditional on denominator > 0. These are candidate boundaries, not a proven backend defect. Earlier successful MMA/GEMM PTX also uses generic local-counter loads/stores, so their presence alone is not a diagnosis. No source rewrite, tolerance change, reclassification of failed run, or full-suite retry.

**Proposed ONE diagnostic, only if D authorizes:** preserve the failed input, packing, scalar arguments, signature, original six active thread coordinates, and launch. Replace only learner body and allocate six output columns (two diagnostic values per original thread). Test POS and packed input independently of the online recurrence, single and nested loop accumulation, and dynamic float32 exponential independently. All loads/stores bounded for this fixed worked fixture. No prior-success reruns; this is a diagnostic, never a learner solution or accepted experiment. Exact reproducible command (fresh external `E149_DIAG` directory, isolated checkout, no shared edits):

```sh
set -eu
test "$(git rev-parse HEAD)" = 227ef2a901552a63580f2fed38810c3b139ec9c8
mkdir "$E149_DIAG"
git show 3461bc2852d6aec802ea172f90f5c2204c6c4b4b:docs/testing/issue-149/compact-continuation/actual-runs/attention--worked.py > "$E149_DIAG/original.py"
printf '%s  %s\n' 14e49314f40d84c78580726e90b2e5032a7b766c12d76e8f7c6124a2753f9250 "$E149_DIAG/original.py" | sha256sum -c -
python - "$E149_DIAG" <<'PY'
from pathlib import Path
import sys
p = Path(sys.argv[1])
s = (p / "original.py").read_text()
begin = "    # LEARNER_BODY_BEGIN\n"
end = "    # LEARNER_BODY_END\n"
assert s.count(begin) == s.count(end) == 1
body = """    t = cuda.grid(1)
    if t < m*(w+1):
        row = t//(w+1)
        col = t%(w+1)
        if col == 0:
            out[row,col] = pos[row]
            out[row,col+w+1] = data[row,0]+10*data[m+n-1,0]+100*data[m+2*n-1,w-1]
        elif col == 1:
            count = 0
            total = 0.0
            for j in range(n):
                if j <= pos[row]:
                    count += 1
                    for z in range(d):
                        total += data[row,z]*data[m+j,z]
            out[row,col] = count
            out[row,col+w+1] = total/scale_divisor
        else:
            out[row,col] = math.exp(float32(data[m+1,0]-data[m+n-1,0]))
            out[row,col+w+1] = math.exp(float32(data[row,0]-data[m+1,0]))
"""
prefix, rest = s.split(begin)
_, suffix = rest.split(end)
s = prefix + begin + body + end + suffix
old = "np.full((M,W+1),-9999,dtype=np.float32)"
assert s.count(old) == 1
s = s.replace(old, "np.full((M,2*(W+1)),-9999,dtype=np.float32)")
compile(s, "diagnostic.py", "exec")
(p / "diagnostic.py").write_text(s)
PY
sha256sum "$E149_DIAG/diagnostic.py"
```

After verifying the same 175 built assets/runtime versions against prior evidence, submit ONLY diagnostic.py to the existing first-value editor (case one), export source and compare exact bytes, Run once, capture actual current source/case/run ID, Console full output/shape/dtype, actual version-1 launch online [1,1,1] x [8,1,1], emitted PTX and checksums (entry footprint expected 30; report actual). No new workflow, native execution or production change. Expected independent rows (columns POS, count, exp(-2), packed checksum, sum of valid dot products, exp(0)): [[2,3,0.1353352832366127,531,4,1],[-1,0,0.1353352832366127,531,0,1]], shape [2,6], float32; 2e-5 abs/rel only for exp. If any field differs preserve exact result and stop. Even if all pass, this does NOT establish recurrence correctness: do not automatically retry original. D decides whether a bounded supported alternative exists or explicitly capability-gates the browser attention recurrence and retains calculated model plus separately labeled unverified GPU-notebook source. KV remains untested, not presumed failed; routing is independent. Recommend D authorize independent remaining chapter validation separately from any blocked attention scope, without bypassing full-output correctness, and keep all five coherent in the single PR unless D authorizes a scope change. No new experiment or handoff to A until D decides. Actual model effort unknown.
