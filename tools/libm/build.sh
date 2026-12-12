#!/usr/bin/env bash
# Device math library for the browser NVPTX compiler.
#
#   tools/libm/build.sh WORKDIR
#
# Numba's CUDA target lowers math.sin and friends to calls into NVIDIA's
# libdevice (__nv_sinf, ...). libdevice ships with the CUDA toolkit under an
# EULA that limits it to systems with NVIDIA GPUs, so the course does not
# bundle it. This builds the same entry points from LLVM libc (Apache-2.0
# WITH LLVM-exception) and, for the functions LLVM libc lacks, musl (MIT).
#
# Outputs WORKDIR/out/libm-nvptx.json: one self-contained LLVM IR snippet per
# symbol plus the symbols each one references, so the compiler appends only
# what a kernel calls (see tools/libm/split.py).
set -euo pipefail

LLVM_REPO=https://github.com/llvm/llvm-project
LLVM_TAG=llvmorg-23.1.0          # same LLVM as the browser NVPTX compiler
EMSCRIPTEN_REPO=https://github.com/emscripten-core/emscripten
EMSCRIPTEN_TAG=4.0.20            # its musl 1.2.x copy
CLANG=${CLANG:-clang-18}         # any clang with the NVPTX target
LLVM_BIN=${LLVM_BIN:-/usr/lib/llvm-18/bin}

HERE=$(cd "$(dirname "$0")" && pwd)
WORK=$(mkdir -p "$1" && cd "$1" && pwd)
cd "$WORK"

sparse() {  # sparse REPO TAG DIR PATH
  if [ ! -d "$3/.git" ]; then
    git clone -q --depth 1 --filter=blob:none --sparse -b "$2" "$1" "$3" 2>/dev/null
    git -C "$3" sparse-checkout set "$4"
  fi
}
sparse "$LLVM_REPO" "$LLVM_TAG" llvm-project libc
sparse "$EMSCRIPTEN_REPO" "$EMSCRIPTEN_TAG" emscripten system/lib/libc/musl

LIBC=$WORK/llvm-project/libc
MUSL=$WORK/emscripten/system/lib/libc/musl
TARGET=(--target=nvptx64-nvidia-cuda -march=sm_70 -nogpulib -O2 -g0
        -ffreestanding -fno-builtin -fno-strict-aliasing -emit-llvm -c)
MUSL_NAMES="acosh asinh atanh cosh sinh tanh erf erfc erff erfcf tgamma tgammaf lgamma_r lgammaf_r"

rm -rf obj out all.bc && mkdir -p obj out

# 1. The __nv_* wrappers and the LLVM libc functions they call.
"$CLANG" "${TARGET[@]}" -std=c++17 -fno-exceptions -fno-rtti \
  -DLIBC_NAMESPACE=__llvm_libc -DLIBC_FULL_BUILD -I"$LIBC" -I"$LIBC/include" \
  "$HERE/nv_math.cpp" -o obj/nv_math.bc
libc() {
  "$CLANG" "${TARGET[@]}" -std=c++17 -fno-exceptions -fno-rtti \
    -DLIBC_NAMESPACE=__llvm_libc -DLIBC_FULL_BUILD -I"$LIBC" -I"$LIBC/include" \
    "$LIBC/src/math/generic/$1.cpp" -o "obj/libc_$1.bc"
}
for f in $(cat "$HERE/nv_math.cpp" "$HERE/shims.cpp" | grep -o '"src/math/[a-z0-9]*\.h"' | sed 's|.*/||; s|\.h"||' | sort -u); do
  libc "$f"
done

# 2. musl, with its public names prefixed so they cannot clash. musl's own
#    helpers (__sin, __expo2, ...) come along; standard functions it calls
#    (exp, log, ...) resolve to LLVM libc through shims.cpp.
musl() {
  local defs=()
  for n in $MUSL_NAMES; do defs+=("-D$n=musl_$n"); done
  "$CLANG" "${TARGET[@]}" -std=c99 -w -nostdinc -D_GNU_SOURCE "${defs[@]}" \
    -I"$MUSL/arch/emscripten" -I"$MUSL/arch/generic" -I"$MUSL/src/include" \
    -I"$MUSL/src/internal" -I"$MUSL/include" "$MUSL/src/math/$1.c" -o "obj/musl_$1.bc"
}
for f in acosh asinh atanh cosh sinh tanh erf erff tgamma tgammaf lgamma_r lgammaf_r; do musl "$f"; done
"$CLANG" "${TARGET[@]}" -std=c++17 -fno-exceptions -fno-rtti \
  -DLIBC_NAMESPACE=__llvm_libc -DLIBC_FULL_BUILD -I"$LIBC" -I"$LIBC/include" \
  "$HERE/shims.cpp" -o obj/shims.bc

# Pull in musl's internal helpers until nothing is undefined.
for _ in 1 2 3 4; do
  "$LLVM_BIN/llvm-link" obj/*.bc -o all.bc
  missing=$("$LLVM_BIN/llvm-nm" -u all.bc | awk '{print $2}' | grep -v '^llvm\.' || true)
  [ -z "$missing" ] && break
  for s in $missing; do
    if [[ $s =~ ^_ZN11__llvm_libc[0-9]+([a-z0-9]+) ]]; then
      f=${BASH_REMATCH[1]}
      [ -f "obj/libc_$f.bc" ] || libc "$f"
      continue
    fi
    [ -f "$MUSL/src/math/$s.c" ] && [ ! -f "obj/musl_$s.bc" ] && musl "$s" || true
  done
done
if [ -n "$missing" ]; then echo "unresolved: $missing" >&2; exit 1; fi

# 3. Keep only __nv_*, inline, and split per symbol.
"$LLVM_BIN/opt" -passes='internalize,globaldce,default<O2>,function(lowerswitch),globaldce' \
  -internalize-public-api-file=<("$LLVM_BIN/llvm-nm" --defined-only obj/nv_math.bc | awk '$3 ~ /^__nv_/ {print $3}') \
  all.bc -o obj/libm.bc
"$LLVM_BIN/llvm-dis" obj/libm.bc -o obj/libm.ll
python3 "$HERE/split.py" obj/libm.ll out/libm-nvptx.json
cat "$LIBC/LICENSE.TXT" > out/libm-LICENSE.txt
printf '\n\n---- musl (%s) ----\n\n' "$(cat "$MUSL/VERSION" 2>/dev/null || echo emscripten $EMSCRIPTEN_TAG)" >> out/libm-LICENSE.txt
cat "$MUSL/COPYRIGHT" >> out/libm-LICENSE.txt
sha256sum out/*
