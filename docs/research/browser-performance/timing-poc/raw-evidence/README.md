# Gate 4 raw-evidence retention (#87)

**Pending durable raw transfer.** The two archive bytes were downloaded anew by C on 30 Nov 2026, with exact archive SHA256, ZIP CRC, both simulator asset digests and recorded PR heads checked. No simulator was executed. [D approval/disposition](https://github.com/snowch/cuda-python-lab/pull/110#issuecomment-7281231305) authorizes this isolated evidence-only follow-up. PR110 is merged; this does not change the conditional desktop-only feasibility conclusion.

- [Original archive 15374614626](https://github.com/snowch/cuda-python-lab/actions/runs/46413849784/artifacts/15374614626), SHA256 `3eed2a6ce80a7073638770b85af532db5b3a23f5bf1a110d45dbba483189f879`.
- [Repeat archive 15380236104](https://github.com/snowch/cuda-python-lab/actions/runs/46422344207/artifacts/15380236104), SHA256 `94ab932d44f1dd64ac5afbd784da216dee62a065fe82b7d9ee80423809ca4c07`.
- Both archives expire 14 Dec 2026.

Local archive preparation and verification (Python stdlib only) succeeded twice, with 66 entries per archive, 64 retained per archive, 69 distinct byte objects across both archives, 1,114,155 object bytes. Manifest SHA256: `fb0e599d1095d0febaa27831a7d972d69a74712f782811fda4cdfb7aeb5faf4c`. A deliberately modified retained text object was rejected. The script's Git blob is `8e714d2fd06756e363fdb016c842cf81451aeb0f`, equal to the locally tested file.

The output directory `generated/` is **not yet committed**. It contains `manifest.json` mapping every archive member to its exact byte digest and deduplicated object, including all distinct raw log groups, PTX, configuration, fixtures, complete per-run JSON/RSS and diagnostics. Only compiled run-ptx.js and run-ptx.wasm are intentionally omitted; their original hashes and byte sizes are retained in the manifest. The sole .bin object is the exact non-executable input fixture. This retains original member bytes, not the original ZIP container or the executable binary bytes. No production assets or workflow changes.

## Bounded execution-only transfer

The current C container has the verified source ZIPs and generated objects but `git ls-remote https://github.com/snowch/cuda-python-lab.git refs/heads/main` fails with `Could not resolve host: github.com`; no gh CLI or GitHub token is available in the container. The connector can create text/blob objects from inline contents but cannot import these local files as a tree. Do not simulate again to recreate evidence.

D may coordinate one network-enabled, authenticated execution-only handoff. Use a fresh dedicated branch/worktree from this PR head (not another agent's branch), fetch the two existing artifacts by ID, and run:

```sh
set -eu
tmp=$(mktemp -d)
for id in 15374614626 15380236104; do
  gh api "repos/snowch/cuda-python-lab/actions/artifacts/$id/zip" > "$tmp/github-actions-artifact-$id.zip"
done
p=docs/research/browser-performance/timing-poc/raw-evidence
python3 "$p/prepare.py" "$p/generated" --archives "$tmp"
python3 "$p/prepare.py" "$p/generated"
git -c core.autocrlf=false add -f -- "$p/generated"
git diff --cached --name-only
# Commit ONLY the generated directory on the isolated handoff branch;
# push that branch and return its full SHA and manifest digest to C.
```

Return the branch/commit, command output and manifest SHA above. C will import only the generated directory's Git tree into its own PR, verify the exact contents and request independent review. No research CI dispatch, no new simulation, no production edits and no merge by the execution agent. Verify the generated tree again from a fresh checkout after commit. Until then, full durable raw retention is not claimed.
