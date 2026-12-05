# Native compiler / notebook checks, CPU-only

No physical GPU was present or used. The task-scoped Python 3.12 virtual
environment was provisioned with the repository's existing
`src/gpu/requirements.txt` plus `nbformat ipython`, the same dependency
install command as the hosted native job. Exact installed versions are
recorded in native-pip-freeze.txt. No changes to system packages or project
runtime dependencies.

Application source 200c7a5… and test-only successor 411ac13…; all browser
production sources unchanged. Native suite results were executed against
411ac13.

- `python tests/test_notebooks.py` passed all 9 tests and validated 118
  exact mastery starter/guided exports with nbformat/Python syntax, along
  with existing core notebook/task evidence.
- `python scripts/check_native.py --ptx --cpu-only` passed 17 core PTX
  compile-only kernels, native investigation kernels and compiler lab.
- `python focused-native-ptx.py` extracts the exact imports/constants
  and original kernel from each candidate fixture without executing host
  allocation or launch, then cross-compiles four distinct byte-identical
  kernel bodies/signatures to SM80, using the repository's pinned
  compiler-version checked explicit-target fixture. All four emitted
  PTX entry points and their hashes are preserved; eight exact fixture
  source SHA mappings correspond to the four compiled bodies. This is
  compiler acceptance only, not native correctness, tool support,
  performance, or successful notebook execution on physical hardware.

The focused script uses original scratch paths. To rerun use a fresh
writable output directory and exact worker candidate-source archive,
without altering the kernel or signature.
