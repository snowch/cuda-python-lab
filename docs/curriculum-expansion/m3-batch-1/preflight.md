# Local preflight — 1 December 2026

Pinned main `314663526852e866e9c70062e9a734d3141f99af`; source snapshot `94d541f573cf4cc87c4fa8efe5640fd771e0625b`. Exact fetched files were manually materialized in a private temporary directory; all six `git hash-object` results matched the connector's exact GitHub blob IDs before the commands below ran. No checkout or simulator available in this environment.

| File | Verified Git blob |
|---|---|
| rectangular.py | b5a99e1ab4b98ebc501adaf96c145792fb53982b |
| adversarial.py | 5e8bbc7e716008bcc9e1a297d536e48139272f6a |
| hierarchical-reduction.py | 13e0d2cf78a3432c3ee42c1cbd2647209818a771 |
| stable-compaction.py | cc94054a6a10ca0c4ae4d435d55b0fae6733360c |
| cases.mjs | 816186dc5de37e7f9d93543e723a2eb0df16f669 |
| oracle-check.mjs | 0b25fc562d56a19835bc070ebf1203f1b27bbe95 |

```text
node --version
v22.16.0
node --check cases.mjs           # rc 0
node --check oracle-check.mjs    # rc 0
node oracle-check.mjs            # rc 0
17 CPU reference cases; manually enumerated checks passed (not GPU execution)
python3 --version
Python 3.13.5
python3 -m py_compile *.py       # rc 0
Generated all 17 source variants using exact checked fixture module.
python3 -m py_compile variants/*.py  # rc 0
All four exact base sources and 17 generated variants: Python syntax passed.
```

The source-variant command imported `cases` and `program` from the exact verified cases.mjs, read the four verified base files, and wrote each fixture's source to variants/<lab>--<id>.py. This confirms the unique replacement anchors and Python grammar of all generated programs. It does not import Numba, compile PTX, execute CUDA, verify device dtype or establish learner mastery. The host-only checks validate reference arithmetic and counterexample distinction, not simulator results.

SHA-256 of exact reference files:
- cases.mjs: 01169db8f5a2f682ad827e71b0533f72e4455e31419f4759bee06f8aaaf306c1
- oracle-check.mjs: d14d59b37885051fd5de83bc683801de3afc88a0ed335ef51c70090a8d2a44a6

Browser harness, browser output, runtime/compiler support for these combinations, actual exported source, responsive integration, and native checks remain outstanding. The first environment blocker is `git ls-remote https://github.com/snowch/cuda-python-lab.git refs/heads/main`, exit 128, "Could not resolve host: github.com"; /workspace unavailable and no gh executable. No repeated network attempts. D to coordinate one execution-only handoff, using the README commands and exact PR head. No production changes or self-merge.
