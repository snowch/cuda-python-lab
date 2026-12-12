#!/usr/bin/env bash
# Reproducible WebAssembly build of GPGPU-Sim for cuda-python-lab.
#
#   tools/gpgpu-sim/build.sh WORKDIR            # browser simulator
#   tools/gpgpu-sim/build.sh WORKDIR pyodide    # also the Pyodide side module
#
# Outputs WORKDIR/out/gpgpu-sim.{js,wasm} (what vendor/gpgpu-sim.*.gz hold)
# and, with "pyodide", WORKDIR/out/libcuda.so (spike: issue #226).
set -euo pipefail

GPGPUSIM_REPO=https://github.com/gpgpu-sim/gpgpu-sim_distribution
GPGPUSIM_COMMIT=c3eeb6d19016960ab66789efdd8a3200cc30222a
ZLIB_REPO=https://github.com/madler/zlib
ZLIB_TAG=v1.3.1
EMSDK_REPO=https://github.com/emscripten-core/emsdk
EMSCRIPTEN_BROWSER=4.0.20   # glue format scripts/build.mjs expects
EMSCRIPTEN_PYODIDE=3.1.58   # ABI of Pyodide 0.27.7
CUDA_HEADERS="nvidia-cuda-runtime-cu12==12.8.90 nvidia-cuda-nvcc-cu12==12.8.93 nvidia-cuda-profiler-api-cu12==12.8.90"
CONFIG=configs/tested-cfgs/SM80_A100/gpgpusim.config

HERE=$(cd "$(dirname "$0")" && pwd)
WORK=$(mkdir -p "$1" && cd "$1" && pwd)
MODE=${2:-browser}
JOBS=${JOBS:-$(nproc)}
cd "$WORK"

fetch() {  # fetch REPO REF DIR: shallow checkout of one commit or tag
  [ -d "$3/.git" ] || git init -q "$3"
  git -C "$3" fetch -q --depth 1 "$1" "$2"
  git -C "$3" -c advice.detachedHead=false checkout -q --force FETCH_HEAD
}

# 1. Sources.
fetch "$GPGPUSIM_REPO" "$GPGPUSIM_COMMIT" gpgpu-sim
git -C gpgpu-sim clean -qfdx
python3 "$HERE/apply_driver_api.py" gpgpu-sim
fetch "$ZLIB_REPO" "$ZLIB_TAG" zlib-src

# 2. CUDA headers. GPGPU-Sim compiles against cuda.h and friends and runs
#    nvcc only to read the version; nothing from NVIDIA is linked or executed.
if [ ! -f cuda/include/cuda.h ]; then
  python3 -m venv cuda-headers
  cuda-headers/bin/pip install -q --no-deps $CUDA_HEADERS
  mkdir -p cuda/bin cuda/lib64
  for d in cuda-headers/lib/python3*/site-packages/nvidia/*/include; do cp -r "$d/." cuda/include/; done
  printf '#!/bin/sh\necho "Cuda compilation tools, release 12.8, V12.8.93"\n' > cuda/bin/nvcc
  chmod +x cuda/bin/nvcc
  : > cuda/lib64/libcudart.so   # CMake's FindCUDAToolkit only checks it exists
fi

# 3. Toolchains.
emsdk_for() {  # emsdk_for VERSION: a separate emsdk per version
  local dir="emsdk-$1"
  [ -d "$dir" ] || git clone -q "$EMSDK_REPO" "$dir"
  "$dir/emsdk" install "$1" >/dev/null
  "$dir/emsdk" activate "$1" >/dev/null
  # shellcheck disable=SC1091
  source "$dir/emsdk_env.sh" >/dev/null 2>&1
}

build_variant() {  # build_variant NAME FLAGS...
  local name=$1; shift
  # Keep the build directory out of assert() messages: same input, same bytes.
  local flags="$* -ffile-prefix-map=$WORK=/build"
  mkdir -p "zlib-$name"
  for f in adler32 compress crc32 deflate gzclose gzlib gzread gzwrite infback \
           inffast inflate inftrees trees uncompr zutil; do
    emcc -O2 $flags -DHAVE_UNISTD_H -c "zlib-src/$f.c" -o "zlib-$name/$f.o"
  done
  rm -f "zlib-$name/libz.a"; emar rcs "zlib-$name/libz.a" "zlib-$name"/*.o
  cp zlib-src/zlib.h zlib-src/zconf.h "zlib-$name/"
  mkdir -p "build-$name"
  CUDA_INSTALL_PATH="$WORK/cuda" emcmake cmake -S gpgpu-sim -B "build-$name" \
    -DCMAKE_BUILD_TYPE=Release -DCUDAToolkit_ROOT="$WORK/cuda" \
    -DCMAKE_CXX_FLAGS="-DGPGPUSIM_NO_THREADS -I$WORK/zlib-$name -Wno-register $flags" \
    -DCMAKE_C_FLAGS="-Wno-register $flags" \
    -DZLIB_INCLUDE_DIR="$WORK/zlib-$name" -DZLIB_LIBRARY="$WORK/zlib-$name/libz.a" \
    -DCMAKE_FIND_ROOT_PATH_MODE_LIBRARY=BOTH -DCMAKE_FIND_ROOT_PATH_MODE_INCLUDE=BOTH \
    -DCMAKE_FIND_ROOT_PATH_MODE_PROGRAM=BOTH >"build-$name/configure.log"
  cmake --build "build-$name" --target entrypoint -j "$JOBS" >"build-$name/build.log"
}

libs() {  # libs NAME: static libraries in link order
  local b="build-$1"
  echo "$b/libentrypoint.a $b/libcuda/libcuda.a $b/src/cuda-sim/libptxsim.a" \
       "$b/src/gpgpu-sim/libgpgpusim.a $b/src/intersim2/libintersim.a" \
       "$b/src/accelwattch/libaccelwattch.a zlib-$1/libz.a"
}

mkdir -p out

# 4. Browser simulator: a standalone module with the SM80_A100 config embedded.
emsdk_for "$EMSCRIPTEN_BROWSER"
build_variant browser -fwasm-exceptions
em++ -O2 -std=c++17 -fwasm-exceptions -I"$WORK/cuda/include" "$HERE/sim_api.cc" \
  -Wl,--whole-archive $(libs browser) -Wl,--no-whole-archive \
  -sMODULARIZE=1 -sEXPORT_NAME=createModuleSimulator \
  -sENVIRONMENT=worker,node --minify=0 \
  -sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=64MB -sSTACK_SIZE=1MB \
  -sEXPORTED_FUNCTIONS=_malloc,_free,_allocate_buffer,_upload_buffer,_download_buffer,_load_module,_launch_kernel \
  -sEXPORTED_RUNTIME_METHODS=HEAPU8 \
  --embed-file "gpgpu-sim/$CONFIG@/sim/gpgpusim.config" \
  -o out/gpgpu-sim.js 2> >(grep -v "ptxinfo_error\|^>>>" >&2)

# 5. Pyodide side module: the CUDA driver API (libcuda.so) for ctypes/Numba.
if [ "$MODE" = pyodide ]; then
  emsdk_for "$EMSCRIPTEN_PYODIDE"
  build_variant pyodide -fPIC -fexceptions
  em++ -O2 -fPIC -fexceptions -sSIDE_MODULE=1 -sWASM_BIGINT \
    -Wl,--whole-archive $(libs pyodide) -Wl,--no-whole-archive \
    -o out/libcuda.so 2> >(grep -v "ptxinfo_error\|^>>>" >&2)
  cp "gpgpu-sim/$CONFIG" out/gpgpusim.config
fi

sha256sum out/*
