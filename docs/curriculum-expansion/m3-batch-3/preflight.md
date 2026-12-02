# E local preflight — 2 December 2026

No authenticated repository checkout or browser/runtime available in E's environment. Retrieved the five authored source blobs at `204feba1a0cea4e15158a008a8e2d6f9a922b1a8`, reconstructed them in a temporary local directory and compared Git blob hashes byte-for-byte. No GitHub clone or network retry, no shared workspace.

| Source | Matching Git blob |
| --- | --- |
| block-choice.py | 6572d6313c933dc36d826397259fd1738e77b4dd |
| challenge.py | 17bb5657b2b60176508a82bba2a584c796906fc1 |
| cases.mjs | e42ec3e3867d3193f46312615d438e61f4b54962 |
| budget.mjs | 91c660ea75f12364b5c98288645b665929bb2f55 |
| oracle-check.mjs | 778d74397c8f97efba0aa49c320f2eb10f883ee7 |

Node v22.16.0, Python 3.13.5. Commands with exit status zero: git hash-object on each of five files; node --check cases.mjs, budget.mjs and oracle-check.mjs; node oracle-check.mjs; node --input-type=module (generate fixtures using exact program(), digest each and sum expected output lengths); python -m py_compile *.py (two bases and four generated variants). Raw summary stdout:

    4 map reference/negative cases, 9 model cases, 6 domain rejections and cap/zero/tie checks passed
    worked-32 b500d0be1e4898c0d346d1840f876fd5952201422e1c27d1111d994928acc909
    compare-64 9eaa0529e93bb0cb53b2a28259806181735000b9ee8bb07d8ffc96920fdb7be1
    held-out-129 bcf3da0b85c215056d97c48bd606c00de565b416fcf03a89ca3415e3e6bee7b0
    omit-final-block 576786a58130c77fd76ee90f1ccc9b56144c8666801068913386d563f63991af
    Expected values: 339
    6 Python syntax checks passed

The host check uses independently listed values plus arithmetic cross-check and enumerates all feasible simultaneous whole-block counts for the hypothetical machine. Model output is not actual occupancy. Python syntax check does not execute or compile CUDA. Browser adapter was source-derived from accepted #126 but not locally syntax-checked or executed; exact browser/build/native evidence pending. Blank challenge source is syntax-checked only, not an actual learner submission. D must release the single bounded execution-only handoff; stop at first unexpected failure, no mocked fallback. No production route, UI, AT, learner or native performance claim. Model GPT-6.2 variant/effort unknown.
