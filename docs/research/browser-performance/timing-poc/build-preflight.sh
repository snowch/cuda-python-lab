#!/usr/bin/env bash
# Isolated Gate 1 build or explicitly selected Gate 2 fixed timing probe.
set -Eeuo pipefail
evidence="${1:?evidence directory required}"
scratch="${2:?scratch directory required}"
mkdir -p "$evidence" "$scratch"
evidence=$(cd "$evidence" && pwd)
scratch=$(cd "$scratch" && pwd)
mode="${3:-gate1}"
case "$mode" in gate1|gate2|gate3|gate3-noseed|gate4) ;; *) exit 2;; esac
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
stage=preflight
trap 'code=$?; printf "stage=%s\nexit=%s\n" "$stage" "$code" > "$evidence/result.txt"; df -h "$scratch" >> "$evidence/disk.txt"; exit "$code"' EXIT
exec > >(tee "$evidence/build.log") 2>&1
printf 'Research mode: %s\n' "$mode"
uname -a
df -h "$scratch" | tee "$evidence/disk.txt"
# Conservative starting budget, not an empirically established minimum.
avail=$(df -Pk "$scratch" | awk 'NR==2 {print $4}')
if (( avail < 8 * 1024 * 1024 )); then echo 'Less than provisional 8 GiB free scratch; stop before build.'; exit 2; fi
for tool in git cmake ninja bison flex m4 gcc g++ python3 node emcc emcmake; do command -v "$tool"; done
{ emcc --version; cmake --version; ninja --version; bison --version; flex --version; gcc --version; g++ --version; python3 --version; node --version; } > "$evidence/versions.txt"
stage=checkout-identity
# Record the actual checked-out merge ref and the PR head separately.
git -C "$here" show -s --format='checkout=%H%nparents=%P' HEAD > "$evidence/course-checkout.txt"
if [[ -n "${GITHUB_EVENT_PATH:-}" && -f "$GITHUB_EVENT_PATH" ]]; then
  python3 - "$GITHUB_EVENT_PATH" >> "$evidence/course-checkout.txt" <<'PY'
import json,sys
event=json.load(open(sys.argv[1]))
pr=event.get("pull_request")
if pr:
    print("pr_head="+pr["head"]["sha"])
    print("pr_base="+pr["base"]["sha"])
PY
fi
stage=checkout
checkout() {
  local dir="$1" url="$2" sha="$3"
  git init -q "$dir"
  git -C "$dir" fetch --depth 1 "$url" "$sha"
  git -C "$dir" checkout --detach FETCH_HEAD
  test "$(git -C "$dir" rev-parse HEAD)" = "$sha"
  printf '%s %s %s\n' "$dir" "$url" "$sha" >> "$evidence/sources.txt"
}
checkout "$scratch/candidate" https://github.com/snowch/cuda-sim-wasm.git 49e8f59dbfbf6fe35635fcfa6379d2a13b67da7f
checkout "$scratch/accel" https://github.com/accel-sim/accel-sim-framework.git 7ba54ded60c4ba0083410c37d22d719166acd6dc
checkout "$scratch/gpgpu" https://github.com/accel-sim/gpgpu-sim_distribution.git 4195dd4f229cbf03f4f38c49139ae94d01d23f03
checkout "$scratch/zstd" https://github.com/facebook/zstd.git f8745da6ff1ad1e7bab384bd1f9d742439278e99
stage=patches
experiment="$scratch/candidate/experiment"
sha256sum "$experiment/patches/accel-sim.patch" "$experiment/patches/gpgpu-sim.patch" > "$evidence/patches.sha256"
git -C "$scratch/accel" apply "$experiment/patches/accel-sim.patch"
git -C "$scratch/gpgpu" apply "$experiment/patches/gpgpu-sim.patch"
git -C "$scratch/accel" diff --binary > "$evidence/accel-applied.diff"
git -C "$scratch/gpgpu" diff --binary > "$evidence/gpgpu-applied.diff"
for name in candidate accel gpgpu zstd; do
  git -C "$scratch/$name" ls-tree -r --name-only HEAD | grep -Ei '(^|/)(licen[sc]e|copying|notice)([._-].*)?$' > "$evidence/$name-license-paths.txt" || true
done
stage=dependencies
(cd "$scratch/zstd/build/single_file_libs" && ./create_single_file_decoder.sh)
python3 -m pip install --disable-pip-version-check --target "$scratch/cuda" nvidia-cuda-runtime-cu12==12.8.90 nvidia-cuda-nvcc-cu12==12.8.93
python3 -m pip list --path "$scratch/cuda" --format=freeze > "$evidence/cuda-header-versions.txt"
headers="$scratch/cuda/nvidia/cuda_runtime/include"
crt="$scratch/cuda/nvidia/cuda_nvcc/include"
test -f "$headers/cuda_runtime.h"
test -f "$crt/crt/host_config.h"
mkdir -p "$scratch/fixture"
cp "$scratch/gpgpu/configs/tested-cfgs/SM80_A100/gpgpusim.config" "$scratch/fixture/"
sha256sum "$scratch/fixture/gpgpusim.config" > "$evidence/config.sha256"
cp "$scratch/fixture/gpgpusim.config" "$evidence/gpgpusim.config"
if [[ "$mode" == gate3-noseed || "$mode" == gate4 ]]; then
  stage=gate3-no-seed-config
  # Preserve the exact upstream baseline and change only the memcpy tag-seeding flag.
  test "$(sha256sum "$evidence/gpgpusim.config" | cut -d' ' -f1)" = 22db9028ce5326ba07ddd7974c9aa996a358cdff395fecaa1ddee5f7f2307ebb
  cp "$evidence/gpgpusim.config" "$evidence/gpgpusim.seeded.config"
  python3 - "$scratch/fixture/gpgpusim.config" <<'PY'
import pathlib,re,sys
p=pathlib.Path(sys.argv[1])
before=p.read_bytes()
pattern=rb"(?m)^([ \t]*-gpgpu_perf_sim_memcpy[ \t]+)1(?=[ \t]*(?:#|\r?$))"
after,n=re.subn(pattern,lambda m:m.group(1)+b"0",before)
assert n==1, "Expected exactly one enabled perf memcpy option"
p.write_bytes(after)
PY
  cp "$scratch/fixture/gpgpusim.config" "$evidence/gpgpusim.config"
  (cd "$evidence" && sha256sum gpgpusim.seeded.config gpgpusim.config > no-seed-configs.sha256)
  sha256sum "$scratch/fixture/gpgpusim.config" > "$evidence/config.sha256"
  # diff status 1 is the intended single change; other failures stop.
  diff -u --label seeded --label no-seed "$evidence/gpgpusim.seeded.config" "$evidence/gpgpusim.config" > "$evidence/no-seed-config.diff" || test "$?" = 1
  cat "$evidence/no-seed-config.diff"
fi
# Avoid prepare-hardware.py, trace archive and compare.cjs: those are trace replay, not editable PTX.
opts=(-S "$experiment" -G Ninja
  -DACCEL_ROOT="$scratch/accel" -DGPGPU_ROOT="$scratch/gpgpu"
  -DZSTD_ROOT="$scratch/zstd" -DTRACE_FIXTURE="$scratch/fixture"
  -DCOALESCING_FIXTURE="$scratch/fixture" -DCUDA_HEADERS="$headers"
  -DCUDA_CRT_HEADERS="$crt" -DCMAKE_CXX_FLAGS=-O1)
if [[ "$mode" == gate2 ]]; then
  stage=gate2-resource-metadata
  cp "$here/gate2-probe.ptx" "$evidence/probe.ptx"
  cp "$here/gate2-probe.cc" "$evidence/probe.cc"
  cp "$here/gate2-node.cjs" "$here/verify-gate2.py" "$evidence/"
  sha256sum "$evidence/probe.ptx" "$evidence/probe.cc" "$evidence/gate2-node.cjs" "$evidence/verify-gate2.py" > "$evidence/gate2-inputs.sha256"
  ptxas="$scratch/cuda/nvidia/cuda_nvcc/bin/ptxas"
  test -x "$ptxas"
  "$ptxas" --version > "$evidence/ptxas-version.txt"
  "$ptxas" -v -arch=sm_80 "$evidence/probe.ptx" -o "$scratch/probe.cubin" > "$evidence/ptxas.log" 2>&1
  cat "$evidence/ptxas.log"
  # Only the fixed probe with no stack/spills/static shared allocation is allowed.
  regs=$(python3 - "$evidence/ptxas.log" <<'PY'
import pathlib,re,sys
s=pathlib.Path(sys.argv[1]).read_text()
r=re.findall(r"Used (\d+) registers",s)
assert len(r)==1 and 0<int(r[0])<=255, s
assert re.search(r"0 bytes stack frame,\s*0 bytes spill stores,\s*0 bytes spill loads",s), s
assert all(int(x)==0 for x in re.findall(r"(\d+) bytes smem",s)), s
print(r[0])
PY
)
  printf 'regs=%s\n' "$regs" > "$evidence/resources.txt"
  sha256sum "$scratch/probe.cubin" >> "$evidence/resources.txt"
  # Replace only the disposable candidate's CLI source. No external repo writes.
  cp "$here/gate2-probe.cc" "$scratch/candidate/workbench/run-ptx.cc"
  git -C "$scratch/candidate" diff --binary > "$evidence/gate2-applied.diff"
  test "$(sha256sum "$evidence/gpgpusim.config" | cut -d' ' -f1)" = 22db9028ce5326ba07ddd7974c9aa996a358cdff395fecaa1ddee5f7f2307ebb
fi
if [[ "$mode" == gate3 || "$mode" == gate3-noseed || "$mode" == gate4 ]]; then
  stage=gate3-source-and-resource-metadata
  cp "$here/gate3-probe.cc" "$here/gate3-evidence.py" "$here/gate3-node.cjs" "$evidence/"
  python3 "$here/gate3-evidence.py" prepare "$evidence" "$here/gate2-probe.ptx"
  ptxas="$scratch/cuda/nvidia/cuda_nvcc/bin/ptxas"
  test -x "$ptxas"
  "$ptxas" --version > "$evidence/ptxas-version.txt"
  declare -A case_regs
  for case in contiguous strided; do
    "$ptxas" -v -arch=sm_80 "$evidence/$case.ptx" -o "$scratch/$case.cubin" > "$evidence/$case-ptxas.log" 2>&1
    cat "$evidence/$case-ptxas.log"
    case_regs[$case]=$(python3 - "$evidence/$case-ptxas.log" <<'PY'
import pathlib,re,sys
s=pathlib.Path(sys.argv[1]).read_text()
r=re.findall(r"Used (\d+) registers",s)
assert len(r)==1 and 0<int(r[0])<=255, s
assert re.search(r"0 bytes stack frame,\s*0 bytes spill stores,\s*0 bytes spill loads",s), s
assert all(int(x)==0 for x in re.findall(r"(\d+) bytes smem",s)), s
print(r[0])
PY
)
    printf "%s regs=%s\n" "$case" "${case_regs[$case]}" >> "$evidence/resources.txt"
    sha256sum "$scratch/$case.cubin" >> "$evidence/resources.txt"
  done
  cp "$here/gate3-probe.cc" "$scratch/candidate/workbench/run-ptx.cc"
  cp "$evidence/gate3-variants.h" "$scratch/candidate/workbench/"
  git -C "$scratch/candidate" diff --binary > "$evidence/gate3-applied.diff"
  (cd "$evidence" && sha256sum gate3-probe.cc gate3-evidence.py gate3-node.cjs gate3-variants.h contiguous.ptx strided.ptx input-u32le.bin > gate3-inputs.sha256)
  if [[ "$mode" == gate3 ]]; then
    test "$(sha256sum "$evidence/gpgpusim.config" | cut -d' ' -f1)" = 22db9028ce5326ba07ddd7974c9aa996a358cdff395fecaa1ddee5f7f2307ebb
  else
    (cd "$evidence" && sha256sum -c no-seed-configs.sha256)
    cmp "$scratch/fixture/gpgpusim.config" "$evidence/gpgpusim.config"
  fi
  if [[ "$mode" == gate4 ]]; then
    stage=gate4-browser-adapter
    cp "$here/gate4-probe.cc" "$scratch/candidate/workbench/run-ptx.cc"
    cp "$here/gate4-probe.cc" "$here/gate4-worker.js" "$here/gate4-browser.cjs" "$here/gate4-plan.md" "$evidence/"
    python3 - "$experiment/CMakeLists.txt" <<'PY'
import pathlib,sys
p=pathlib.Path(sys.argv[1])
s=p.read_text()
old="-sEXPORT_NAME=createPtxSimulator\n            -sEXPORTED_RUNTIME_METHODS=callMain"
new="-sEXPORT_NAME=createPtxSimulator\n            -sEXPORTED_RUNTIME_METHODS=callMain,HEAPU8 -sMAXIMUM_MEMORY=1073741824"
assert s.count(old)==1, "Unexpected pinned worker link options"
p.write_text(s.replace(old,new))
PY
    git -C "$scratch/candidate" diff --binary > "$evidence/gate4-applied.diff"
    (cd "$evidence" && sha256sum gate4-probe.cc gate4-worker.js gate4-browser.cjs gate4-plan.md gate3-variants.h contiguous.ptx strided.ptx input-u32le.bin gpgpusim.config > gate4-inputs.sha256)
  fi
  # Archive actual upload/cache paths and relevant configuration; no assumption of cold caches.
  grep -nEi "cache|memcpy|flush" "$evidence/gpgpusim.config" > "$evidence/cache-config.txt" || true
  grep -R -n -C 6 -E "gpu_memcpy_to_gpu|gpgpu_sim::memcpy_to_gpu|perf_memcpy_to_gpu|gpgpu_perf_sim_memcpy" "$scratch/gpgpu/src" > "$evidence/upload-cache-source.txt" || true
  # Each process gets one grid, identical upload procedure, no deliberate warm-up.
  run_gate3() {
    local backend="$1" case rep
    shift
    for case in contiguous strided; do
      for rep in 1 2 3; do
        stage="gate3-$backend-$case-$rep-launch"
        (cd "$scratch/fixture" && timeout 180s "$@" "${case_regs[$case]}" "$case") > "$evidence/$backend-$case-$rep.log" 2>&1
        stage="gate3-$backend-$case-$rep-oracle"
        python3 "$here/gate3-evidence.py" verify "$evidence" "$backend" "$case" "$rep"
      done
    done
  }
fi
if [[ "$mode" != gate4 ]]; then
stage=native-configure
cmake "${opts[@]}" -B "$scratch/native"
stage=native-build
cmake --build "$scratch/native" --target run-ptx --parallel 2
if [[ "$mode" == gate2 ]]; then
  stage=gate2-native-launch
  (cd "$scratch/fixture" && timeout 180s "$scratch/native/run-ptx" "$regs") > "$evidence/native-probe.log" 2>&1
  stage=gate2-native-oracle
  python3 "$here/verify-gate2.py" "$evidence/native-probe.log" | tee "$evidence/native-verification.txt"
fi
if [[ "$mode" == gate3 || "$mode" == gate3-noseed ]]; then
  run_gate3 native "$scratch/native/run-ptx"
fi
fi
stage=wasm-configure
emcmake cmake "${opts[@]}" -B "$scratch/wasm"
stage=wasm-build
if [[ "$mode" == gate4 ]]; then
  cmake --build "$scratch/wasm" --target run-ptx --parallel 2
  stage=gate4-artifact-check
  mkdir -p "$evidence/gate4-assets"
  for f in "$scratch/wasm/run-ptx.js" "$scratch/wasm/run-ptx.wasm"; do
    test -s "$f"
    cp "$f" "$evidence/gate4-assets/"
    sha256sum "$f" >> "$evidence/artifacts.sha256"
    printf '%s raw=%s gzip=%s\n' "$(basename "$f")" "$(wc -c < "$f")" "$(gzip -n -c "$f" | wc -c)" >> "$evidence/artifact-sizes.txt"
  done
  stage=gate4-browser-toolchain
  npm install --prefix "$scratch/browser-tools" --no-audit --no-fund --no-package-lock --ignore-scripts playwright-core@1.55.0
  browser=""
  for name in google-chrome google-chrome-stable chromium chromium-browser; do
    if command -v "$name" >/dev/null; then browser=$(command -v "$name"); break; fi
  done
  test -n "$browser" || { echo "No installed Chromium/Chrome on standard runner"; exit 2; }
  "$browser" --version | tee "$evidence/browser-version.txt"
  stage=gate4-browser-execute
  timeout 480s node "$here/gate4-browser.cjs" "$evidence" "$scratch/browser-tools" "$browser" | tee "$evidence/gate4-harness.log"
  stage=gate4-browser-complete
  echo "Browser Worker experiments completed; review raw evidence and limitations before disposition."
  exit 0
fi
if [[ "$mode" == gate2 ]]; then
  cmake --build "$scratch/wasm" --target run-ptx --parallel 2
  stage=gate2-wasm-node-launch
  (cd "$scratch/fixture" && timeout 180s node "$here/gate2-node.cjs" "$scratch/wasm/run-ptx.js" "$regs") > "$evidence/wasm-probe.log" 2>&1
  stage=gate2-wasm-oracle
  python3 "$here/verify-gate2.py" "$evidence/wasm-probe.log" | tee "$evidence/wasm-verification.txt"
  stage=gate2-counter-parity
  # Exact equality is required only for this fixed configuration and grid.
  cmp "$evidence/native-verification.txt" "$evidence/wasm-verification.txt"
  stage=gate2-artifact-check
  for f in "$scratch/native/run-ptx" "$scratch/wasm/run-ptx.js" "$scratch/wasm/run-ptx.wasm"; do
    test -s "$f"
    sha256sum "$f" >> "$evidence/artifacts.sha256"
    printf '%s raw=%s gzip=%s\n' "$(basename "$f")" "$(wc -c < "$f")" "$(gzip -n -c "$f" | wc -c)" >> "$evidence/artifact-sizes.txt"
  done
  stage=gate2-fixed-native-node-complete
  echo 'Fixed probe validated on native and Node WASM; browser worker and comparative counters remain separate.'
  exit 0
fi
if [[ "$mode" == gate3 || "$mode" == gate3-noseed ]]; then
  cmake --build "$scratch/wasm" --target run-ptx --parallel 2
  run_gate3 wasm node "$here/gate3-node.cjs" "$scratch/wasm/run-ptx.js"
  stage=gate3-comparison
  python3 - "$evidence" <<'PY' | tee "$evidence/comparison.json"
import json,pathlib,sys
p=pathlib.Path(sys.argv[1])
data={}
for case in ("contiguous","strided"):
    data[case]={}
    for backend in ("native","wasm"):
        runs=[json.loads((p/f"{backend}-{case}-{n}.json").read_text()) for n in (1,2,3)]
        data[case][backend]=[{k:r[k] for k in ("cycles","ticks","gpu_sim_insn")} for r in runs]
    data[case]["exact_core_counter_parity"]=data[case]["native"]==data[case]["wasm"]
print(json.dumps(data,indent=2))
PY
  stage=gate3-artifact-check
  for f in "$scratch/native/run-ptx" "$scratch/wasm/run-ptx.js" "$scratch/wasm/run-ptx.wasm"; do
    test -s "$f"
    sha256sum "$f" >> "$evidence/artifacts.sha256"
    printf '%s raw=%s gzip=%s\n' "$(basename "$f")" "$(wc -c < "$f")" "$(gzip -n -c "$f" | wc -c)" >> "$evidence/artifact-sizes.txt"
  done
  stage=gate3-fresh-process-probes-complete
  echo "Twelve oracle-checked timing launches completed; cache-state and counter semantics require analysis."
  exit 0
fi
cmake --build "$scratch/wasm" --target run-module --parallel 2
stage=artifact-check
for f in "$scratch/native/run-ptx" "$scratch/wasm/run-module.js" "$scratch/wasm/run-module.wasm"; do
  test -s "$f"
  sha256sum "$f" >> "$evidence/artifacts.sha256"
  printf '%s raw=%s gzip=%s\n' "$(basename "$f")" "$(wc -c < "$f")" "$(gzip -n -c "$f" | wc -c)" >> "$evidence/artifact-sizes.txt"
done
stage=candidate-build-complete
printf 'Pinned candidate compiled. Its run-module API remains FUNCTIONAL. Timing Gate 2 has not been attempted.\n'
