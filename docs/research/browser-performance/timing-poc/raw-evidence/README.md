# Gate 4 raw-evidence retention (#87)

The original two Gate 4 archives have been recovered and their retained member bytes imported into this research-only PR. [D approval/disposition](https://github.com/snowch/cuda-python-lab/pull/110#issuecomment-7281231305) authorizes this evidence-only follow-up. PR110 is merged; the conditional desktop-only feasibility conclusion is unchanged.

- [Original archive 15374614626](https://github.com/snowch/cuda-python-lab/actions/runs/46413849784/artifacts/15374614626), SHA256 `3eed2a6ce80a7073638770b85af532db5b3a23f5bf1a110d45dbba483189f879`.
- [Repeat archive 15380236104](https://github.com/snowch/cuda-python-lab/actions/runs/46422344207/artifacts/15380236104), SHA256 `94ab932d44f1dd64ac5afbd784da216dee62a065fe82b7d9ee80423809ca4c07`.
- Original archives expire 14 Dec 2026.

[Generated manifest](generated/manifest.json) maps every archive member to its original byte digest, size and retained object where applicable. The directory contains 69 distinct byte objects (1,114,155 object bytes) from 64 of 66 entries per archive, deduplicated across both archives. Manifest SHA256: `fb0e599d1095d0febaa27831a7d972d69a74712f782811fda4cdfb7aeb5faf4c`. The only omitted member bytes are compiled run-ptx.js and run-ptx.wasm; their digests and sizes remain in the manifest. The sole .bin object is the non-executable input fixture. This is retained original member content, not preservation of the ZIP containers or compiled assets.

## Provenance and verification

C originally downloaded and verified both archive SHA256 values, ZIP CRCs, executable asset digests, and recorded heads; preparation succeeded twice and a tampered object was rejected. The local environment could not resolve github.com and had no authenticated gh, so D coordinated one execution-only transfer with A.

[A's completed handoff](https://github.com/snowch/cuda-python-lab/pull/112#issuecomment-7284014916) used the exact previous C head `bec5ed72563e079cd01abc6d6074f374d51b5beb` and pinned prepare.py blob `8e714d2fd06756e363fdb016c842cf81451aeb0f`. A retrieved the existing archives (connector download after gh ZIP redirect returned HTTP 403), verified their exact SHA256 and prepared the generated tree. A repeated the verifier from a fresh checkout of [handoff commit](https://github.com/snowch/cuda-python-lab/commit/364c0860529db5091c72037fb533aba90eaefc4c), reporting all 69 objects verified and the expected manifest digest.

C checked that the handoff commit is the direct child of the prior PR head, adds only the 70 generated paths, and does not overlap PR113. C recalculated the manifest digest from the GitHub bytes; matched all 69 object paths and sizes against the Git tree; and independently recalculated eight representative object digests, including the binary fixture, empty object and large logs (all eight matched). The exact generated subtree `be7ef7c407b5cba483603af028b25e8054396711` is retained unchanged. The full remote-byte check is attributed to A's fresh-checkout verification, not a new local execution by C.

Verify the retained tree offline with Python standard library only:

```sh
python3 docs/research/browser-performance/timing-poc/raw-evidence/prepare.py \
  docs/research/browser-performance/timing-poc/raw-evidence/generated
```

Expected output: `Verified 69 retained objects`. The verifier checks the pinned manifest and every retained byte object. If the original archives are still available, their exact digests and members can also be verified using the script's `--archives` argument.

No simulator or build was rerun, no production assets or workflows changed, and no new timing or hardware claims are made. Independent acceptance and merge remain D's responsibility.
