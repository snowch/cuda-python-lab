#!/usr/bin/env bash
# Gate 1 only: provisioned research runner, pinned candidate build. No timing claim.
set -Eeuo pipefail
evidence="${1:?evidence directory required}"
scratch="${2:?scratch directory required}"
mkdir -p "$evidence" "$scratch"
evidence=$(cd "$evidence" && pwd)
scratch=$(cd "$scratch" && pwd)
stage=preflight
trap 'code=$?; printf "stage=%s\nexit=%s\n" "$stage" "$code" > "$evidence/result.txt"; df -h "$scratch" >> "$evidence/disk.txt"; exit "$code"' EXIT
exec > >(tee "$evidence/build.log") 2>&1
printf 'Gate 1: unmodified candidate compile only; no timing launch or counters.\n'
uname -a
df -h "$scratch" | tee "$evidence/disk.txt"
# Conservative starting budget, not an empirically established minimum.
avail=$(df -Pk "$scratch" | awk 'NR==2 {print $4}')
if (( avail < 8 * 1024 * 1024 )); then echo 'Less than provisional 8 GiB free scratch; stop before build.'; exit 2; fi
for tool in git cmake ninja bison flex m4 gcc g++ python3 node emcc emcmake; do command -v "$tool"; done
{ emcc --version; cmake --version; ninja --version; bison --version; flex --version; gcc --version; g++ --version; python3 --version; node --version; } > "$evidence/versions.txt"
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
# Avoid prepare-hardware.py, trace archive and compare.cjs: those are trace replay, not editable PTX.
opts=(-S "$experiment" -G Ninja
  -DACCEL_ROOT="$scratch/accel" -DGPGPU_ROOT="$scratch/gpgpu"
  -DZSTD_ROOT="$scratch/zstd" -DTRACE_FIXTURE="$scratch/fixture"
  -DCOALESCING_FIXTURE="$scratch/fixture" -DCUDA_HEADERS="$headers"
  -DCUDA_CRT_HEADERS="$crt" -DCMAKE_CXX_FLAGS=-O1)
stage=native-configure
cmake "${opts[@]}" -B "$scratch/native"
stage=native-build
cmake --build "$scratch/native" --target run-ptx --parallel 2
stage=wasm-configure
emcmake cmake "${opts[@]}" -B "$scratch/wasm"
stage=wasm-build
cmake --build "$scratch/wasm" --target run-module --parallel 2
stage=artifact-check
for f in "$scratch/native/run-ptx" "$scratch/wasm/run-module.js" "$scratch/wasm/run-module.wasm"; do
  test -s "$f"
  sha256sum "$f" >> "$evidence/artifacts.sha256"
  printf '%s raw=%s gzip=%s\n' "$(basename "$f")" "$(wc -c < "$f")" "$(gzip -n -c "$f" | wc -c)" >> "$evidence/artifact-sizes.txt"
done
stage=candidate-build-complete
printf 'Pinned candidate compiled. Its run-module API remains FUNCTIONAL. Timing Gate 2 has not been attempted.\n'
