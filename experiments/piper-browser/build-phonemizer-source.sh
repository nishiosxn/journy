#!/usr/bin/env bash
set -euo pipefail
ROOT="$(pwd)"
WORK="$(mktemp -d)"
PIPER=5f92f0be450da6d26bf0321f814411b1369f1e49
ESPEAK=ed530aa113046142eb5115cf2fc9157854d0ffe1
ESPEAK_HASH=e4e262cbe34f7fe21f91f1ba3397f2728e1f30eafbae7853f2b753a9ed13f0dd
mkdir -p "$ROOT/public/voice" "$ROOT/source-evidence"
cd "$WORK"
git clone --filter=blob:none https://github.com/csukuangfj/piper-phonemize.git piper
git -C piper checkout --detach "$PIPER"
test "$(git -C piper rev-parse HEAD)" = "$PIPER"
curl -fsSL --retry 2 --max-time 120 "https://github.com/csukuangfj/espeak-ng/archive/$ESPEAK.zip" -o "espeak-ng-$ESPEAK.zip"
echo "$ESPEAK_HASH  espeak-ng-$ESPEAK.zip" | sha256sum -c -
unzip -q "espeak-ng-$ESPEAK.zip"
mv "espeak-ng-$ESPEAK" espeak
cmake -S espeak -B native -DCMAKE_BUILD_TYPE=Release -DBUILD_ESPEAK_NG_EXE=ON -DBUILD_ESPEAK_NG_TESTS=OFF -DUSE_MBROLA=OFF -DUSE_LIBSONIC=OFF -DUSE_LIBPCAUDIO=OFF -DUSE_ASYNC=OFF -DUSE_KLATT=OFF -DUSE_SPEECHPLAYER=OFF
cmake --build native --target data -j 2
test -s native/espeak-ng-data/phontab
test -s native/espeak-ng-data/fr_dict
mkdir -p piper/wasm/browser/assets
cp -a native/espeak-ng-data piper/wasm/browser/assets/
cp "espeak-ng-$ESPEAK.zip" piper/
git clone --depth 1 --branch 4.0.23 https://github.com/emscripten-core/emsdk.git emsdk
git -C emsdk rev-parse HEAD | tee "$ROOT/source-evidence/emsdk-commit.txt"
cd emsdk
./emsdk install 4.0.23
./emsdk activate 4.0.23
source ./emsdk_env.sh
cd ../piper
bash build-wasm-simd-browser.sh
out=build-wasm-simd-browser/install/bin/wasm/browser
cp "$out"/piper-phonemize-wasm-main.{js,wasm,data} "$out"/piper-phonemize.js "$ROOT/public/voice/"
git archive --format=tar.gz --prefix=piper-phonemize/ -o "$ROOT/source-evidence/piper-phonemize-$PIPER.tar.gz" "$PIPER"
cp "../espeak-ng-$ESPEAK.zip" "$ROOT/source-evidence/"
cp LICENSE.md "$ROOT/source-evidence/PIPER-LICENSE.md"
cp ../espeak/COPYING "$ROOT/source-evidence/ESPEAK-COPYING"
cp "$ROOT/build-phonemizer-source.sh" "$ROOT/source-evidence/"
sha256sum "$ROOT"/public/voice/piper-phonemize* > "$ROOT/source-evidence/phonemizer-binary-sha256.txt"
printf 'Piper phonemize %s\nESpeak %s\nEmscripten 4.0.23\n' "$PIPER" "$ESPEAK" > "$ROOT/source-evidence/versions.txt"
