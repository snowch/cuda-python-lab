# Local preflight — 1 December 2026

Pinned accepted app e54cbfb1feb7790ef4121992270de93dcae738a7. GitHub connector branch, isolated local scratch directory /tmp/e126-preflight, no mounted authenticated checkout or gh executable found. Prior #120 checkout network blocker remains; no repeated clone/DNS attempt. The four files manually materialized below match the fetched Git blob identities exactly. Node v22.16.0, Python 3.13.5.

| File | Git blob | SHA-256 |
|---|---|---|
| volume.py | a00f86645cad1610d85c7c17f180b754027a2e13 | 080a8e61936845016c1053edb4c8bac7197772e2406661eb8c2660cf87bd8d63 |
| scatter.py | b432f7bfaa88c689f794520d4ac4371525fb5f9e | 4c95d3da4b90bf055366158cca1901457497d992c3288fc92ddb0d18dae9815b |
| cases.mjs | 915c3754cf7c09b8bc12655f0f0db1ffdf3b4c0a | e090b2fcf8fd59efd2d1a1decfb6277342498223fab04befffa941f9ff0b3909 |
| oracle-check.mjs | c3caa037e8de254b05499689adf780287e9c1359 | 5eb5939692dd2a4371d026d8a3df9a7174ae46ea0f282fc16b5e8c8cba885ac9 |

Commands exited 0: git hash-object each file; node --check cases.mjs and oracle-check.mjs; node oracle-check.mjs printed "8 independent expected outcomes and 3 invalid-domain cases passed"; python -m py_compile volume.py scatter.py; generated all eight fixture programs via exact cases.mjs program() and py_compile each. 10/10 Python syntax checks; this is NOT Numba PTX compilation, GPU execution or browser execution. Six correct reference outcomes and two intentionally incorrect safe outputs were checked against hand-computed arrays (95 total values); domain rejection exercised three bad inputs. The scatter oracle checks conservation as well as full bin values. The existing batch-1 genuine browser driver was adapted using pinned successful-launch record schema; its syntax and eight actual runs remain to be checked in the authenticated checkout. It records exact source/case/run freshness, visible/stored output, actual successful launch grid/block/ordinal/total threads. No rendered staged UI, external skill, learner, physical hardware or performance test. Reviewed AGENTS and shared course guide directly. Do not infer cuda.grid(3) support from the three-dimensional ABI alone. Stop on first actual error and retain it. Model GPT-6.2, variant/effort unknown.
