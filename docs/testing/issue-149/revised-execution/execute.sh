#!/bin/bash
set -eu
cd /workspace/cuda149-revised-a
ev=/tmp/149-revised-a
p=docs/curriculum-expansion/ai-kernel-batch-6
export EXPECTED_HEAD=3043d59acfa1bcb027f57709e6d99a410318c668
export E149_EVIDENCE="$ev/actual-runs" E149_UI="$ev/actual-ui"
export PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium
test "$(git rev-parse HEAD)" = "$EXPECTED_HEAD"
git rev-parse HEAD > "$ev/head.txt"
sha256sum "$p"/*.mjs "$p"/native-gemm.py "$p"/README.md > "$ev/source-hashes.txt"
{ node --version; python --version; /usr/bin/chromium --version; } > "$ev/versions.txt"
run() {
  name=$1; shift
  set +e
  "$@" >"$ev/$name.stdout" 2>"$ev/$name.stderr"
  rc=$?
  set -e
  printf '%s %s\n' "$name" "$rc" | tee -a "$ev/status.txt"
  return "$rc"
}
for f in "$p"/*.mjs; do run "syntax-$(basename "$f")" node --check "$f"; done
run syntax-native python -c 'import pathlib,sys; p=pathlib.Path(sys.argv[1]); compile(p.read_text(),str(p),"exec")' "$p/native-gemm.py"
run model node --test "$p/model.test.mjs"
run build npm run build
cp dist/release.json "$ev/release.json"
run browser node --test "$p/browser.test.mjs"
run model-ui node --test "$p/model-ui.test.mjs"
