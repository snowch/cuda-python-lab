#!/usr/bin/env bash
# Invoke only after guarded merge, successful exact Pages deployment and
# orchestrator release of the single browser slot. No GitHub writes.
set -euo pipefail
here="$(dirname "$(readlink -f "$0")")"
commit="${1:?Usage: run.sh EXACT_MERGE_SHA [EXACT_RELEASE_ID]}"
release="${2:-}"
[[ "$commit" =~ ^[0-9a-f]{40}$ ]] || { echo 'Expected exact merge SHA'; exit 2; }
[[ -z "$release" || "$release" =~ ^[0-9a-f]{64}$ ]] || { echo 'Expected exact release ID'; exit 2; }
attempt="$here/attempt-$(date -u +%Y%m%dT%H%M%SZ)-$$"
mkdir "$attempt"
cp "$here"/{prepare.py,common.mjs,public-browser.mjs,warm-replay.mjs,reference-prior-manifest.json,reference-prior-worker.js,reference-candidate-manifest.json,reference-candidate-index.html,reference-sha256sums.txt,fixtures.json,independent-cpu-oracle.json,independent-cpu-oracle.py} "$attempt/"
cd "$attempt"
{
  date -u
  pwd
  df -h .
  free -h
  printf 'Threads: '; ps -eLf | wc -l
  printf 'Zombies: '; ps -eo stat | grep -c '^Z' || true
  node -v
  /usr/bin/chromium --version
} | tee environment-before.log
available="$(df -Pk . | awk 'NR==2 {print $4}')"
(( available >= 3145728 )) || { echo 'Less than 3GiB free; no browser launched.';exit 3; }
sha256sum -c reference-sha256sums.txt
runstep() {
   local label="$1";shift
   set +e
   "$@" 2>&1 | tee "$label.log"
   local rc="${PIPESTATUS[0]}"
   set -e
   echo "$rc" > "$label.exit"
   return "$rc"
}
cleanup() {
  {
    date -u
    df -h .
    free -h
    printf 'Threads: '; ps -eLf | wc -l
    printf 'Zombies: '; ps -eo stat | grep -c '^Z' || true
  } > environment-after.log
  # Hash all raw archived outputs, excluding already individually verified
  # immutable asset downloads and local symlinks used by the warm replay.
  find . -type f ! -path './releases/*' ! -path './replay/*' ! -name SHA256SUMS -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS
  printf 'Evidence attempt: %s\n' "$attempt"
}
trap cleanup EXIT
prepare_args=(--commit "$commit")
if [[ -n "$release" ]];then prepare_args+=(--release "$release");fi
runstep prepare-publication timeout 600s python prepare.py "${prepare_args[@]}"
runstep direct-public timeout 300s node public-browser.mjs
export PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium
runstep warm-publication timeout 300s node --test warm-replay.mjs
# Detect a release rollover during browser replay; do not accept stale root.
python - <<'PY'
import json,subprocess
x=json.load(open('prepared.json'))
raw=subprocess.check_output(['curl','-fLsS','--max-time','30',x['root']+'release.json'])
open('root-release-after-browser.json','wb').write(raw)
r=json.loads(raw)
assert r['commit']==x['expectedCommit'] and r['id']==x['id'], 'root publication changed during browser verification'
print('Exact release remains current after browser replay:',r['commit'],r['id'])
PY
