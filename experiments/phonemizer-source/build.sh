#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
set -euo pipefail
cd "$(dirname "$0")"
HERE="$PWD"; WORK="$HERE/work"; OUT="$HERE/out"
# Keep paths, dates and locale out of the shipped WASM/JS assets.
export LC_ALL=C TZ=UTC SOURCE_DATE_EPOCH=1700000000
MAP="-ffile-prefix-map=$HERE=/journy/phonemizer"
mkdir -p "$WORK" "$OUT"
ES=0f65aa301e0d6bae5e172cc74197d32a6182200f
PH=bfc2e7549957829b0227c66a305d11cc88167bda
# Fetch exact commits, never moving branches.
checkout(){ git init -q "$2"; git -C "$2" fetch -q --depth=1 "$1" "$3"; git -C "$2" checkout -q --detach FETCH_HEAD; test "$(git -C "$2" rev-parse HEAD)" = "$3"; }
# Rebuild from the extracted source offer, without fetching the upstream trees.
ARCHIVE="${JOURNY_SOURCE_ARCHIVE:-}"
if [[ -n "$ARCHIVE" ]]; then
  ARCHIVE="$(cd "$ARCHIVE" && pwd)"
  test ! -e "$WORK/espeak" && test ! -e "$WORK/phonemize"
  grep -Fx "espeak=$ES" "$ARCHIVE/provenance.txt"
  grep -Fx "phonemize=$PH" "$ARCHIVE/provenance.txt"
  cp -a "$ARCHIVE/upstream/espeak" "$WORK/espeak"
  cp -a "$ARCHIVE/upstream/phonemize" "$WORK/phonemize"
  patch --batch --forward -d "$WORK/espeak" -p1 < "$ARCHIVE/espeak.patch"
  patch --batch --forward -d "$WORK/phonemize" -p1 < "$ARCHIVE/phonemize.patch"
else
  checkout https://github.com/rhasspy/espeak-ng.git "$WORK/espeak" "$ES"
  checkout https://github.com/wide-video/piper-phonemize.git "$WORK/phonemize" "$PH"
  # Disable optional audio libraries and the automatic Sonic fetch. No extra code needed for phonemization.
  printf '%s\n' '# Journy patch: all optional audio libraries disabled' > "$WORK/espeak/cmake/deps.cmake"
  # Unused include would otherwise require ONNX native headers for the text-only adapter.
  sed -i '/^#include <onnxruntime_cxx_api.h>$/d' "$WORK/phonemize/src/phonemize.cpp"
fi
FLAGS=(-DBUILD_SHARED_LIBS=OFF -DBUILD_TESTING=OFF -DUSE_MBROLA=OFF -DUSE_LIBSONIC=OFF -DUSE_LIBPCAUDIO=OFF -DUSE_KLATT=OFF -DUSE_SPEECHPLAYER=OFF -DUSE_ASYNC=OFF -DCMAKE_BUILD_TYPE=Release)
cmake -S "$WORK/espeak" -B "$WORK/native" "${FLAGS[@]}" -DCMAKE_C_FLAGS="$MAP" -DCMAKE_CXX_FLAGS="$MAP"
cmake --build "$WORK/native" --target data -j2
emcmake cmake -S "$WORK/espeak" -B "$WORK/wasm" "${FLAGS[@]}" -DCMAKE_C_FLAGS="$MAP -include ctype.h -include wchar.h -include wctype.h" -DCMAKE_CXX_FLAGS="$MAP"
cmake --build "$WORK/wasm" --target espeak-ng ucd -j2
S="$WORK/phonemize/src"
COMMON=(-std=c++17 -O3 "$MAP" -I"$S" -I"$WORK/espeak/src/include" "$HERE/driver.cpp" "$S/phonemize.cpp" "$S/phoneme_ids.cpp")
c++ "${COMMON[@]}" "$WORK/native/src/libespeak-ng/libespeak-ng.a" "$WORK/native/src/ucd-tools/libucd.a" -lm -o "$OUT/native"
em++ "${COMMON[@]}" "$WORK/wasm/src/libespeak-ng/libespeak-ng.a" "$WORK/wasm/src/ucd-tools/libucd.a" -sMODULARIZE=1 -sEXPORT_ES6=1 -sINVOKE_RUN=0 -sALLOW_MEMORY_GROWTH=1 -sEXIT_RUNTIME=0 -sEXPORTED_RUNTIME_METHODS=callMain --preload-file "work/native/espeak-ng-data@/espeak-ng-data" -o "out/phonemizer.mjs"
# Record source identities, patches and compiler. Do not upload binaries.
printf 'espeak=%s\nphonemize=%s\n' "$ES" "$PH" > "$OUT/provenance.txt"
emcc --version >> "$OUT/provenance.txt"
if [[ -n "$ARCHIVE" ]]; then
  cp "$ARCHIVE/espeak.patch" "$OUT/espeak.patch"
  cp "$ARCHIVE/phonemize.patch" "$OUT/phonemize.patch"
else
  git -C "$WORK/espeak" diff > "$OUT/espeak.patch"
  git -C "$WORK/phonemize" diff > "$OUT/phonemize.patch"
fi
sha256sum "$OUT"/phonemizer.{mjs,wasm,data} >> "$OUT/provenance.txt"
cat "$OUT/provenance.txt"
