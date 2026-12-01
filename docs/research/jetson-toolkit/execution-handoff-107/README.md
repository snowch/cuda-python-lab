# A execution-only evidence for #107 / PR117

D release: https://github.com/snowch/cuda-python-lab/pull/117#issuecomment-7296069101
C source/hash handoff: https://github.com/snowch/cuda-python-lab/pull/117#issuecomment-7295508037

Exact corrected source head addf41104344ca7e092e40f52b639d2be4219a0c. Isolated detached sparse checkout, x86_64 non-root Debian Linux, Python 3.12.14, no L4T/model, no toolkit on PATH. No installation or native GPU/driver workload. Only permitted default inventory and explicitly gated device attempt executed once, with new external output directories.

Commands from kit directory (output directory tokens stand for distinct new directories):
- `sha256sum README.md device_probe.py reference.cu test_verify.py vector_add.py verify.py`: all six recorded; three supplied hashes verified.
- `python3 -m py_compile verify.py device_probe.py vector_add.py test_verify.py`: rc 0.
- `python3 -m unittest -v test_verify`: rc 0, all 9 tests passed (including 36 matrix combinations and 9 synthetic provenance cases in their respective tests).
- `python3 verify.py --out <inventory>`: rc 0, stage_completed true, target null.
- `python3 verify.py --stage device --allow-native --out <device>`: rc 1, expected native-gate skip, stage_completed false, target null; NO driver-device record.
- Independent SHA-256 and byte-length recomputation of every manifest entry, set equality against the actual directory, and provenance/command checks: 7/7 entries in each directory, both targets null and no driver-device attempt.

Actual separate stdout/stderr, statuses, version/source hashes, commands, summaries and collector manifests retained. Inventory's package query exits 1 because NVIDIA packages are absent, other native tool queries are skipped; the first explicit native blocker is the non-Jetson model/architecture/L4T gate. No physical hardware evidence, no profiler/native claim, no production importer. C retains implementation and READY_FOR_REVIEW responsibility.
