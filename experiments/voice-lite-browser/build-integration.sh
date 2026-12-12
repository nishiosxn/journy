#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
set -euo pipefail
cd "$(dirname "$0")"
command -v emcc >/dev/null || { echo "Activate exact emsdk 3.1.47 before building"; exit 1; }
emcc --version | head -n1 | grep -q '3\.1\.47'
bash ../phonemizer-source/build.sh
npm ci --no-audit --no-fund
npx vite build --config vite.integration.config.js
D=../../dist/piper
P="$D/models/fr/fr_FR/siwis/medium"
mkdir -p "$P" "$D/runtime" "$D/licenses" "$D/source"
BASE=https://huggingface.co/rhasspy/piper-voices/resolve/c10ece1aade47bb51c153c893d14e5bf8e5b7117/fr/fr_FR/siwis/medium
for name in fr_FR-siwis-medium.onnx fr_FR-siwis-medium.onnx.json MODEL_CARD; do curl -fsSL --retry 2 "$BASE/$name" -o "$P/$name"; done
(cd "$P"; printf '%s\n' '641d1ab097da2b81128c076810edb052b385decc8be3381814802a64a73baf99  fr_FR-siwis-medium.onnx' '39479916c2db192b5ac9764daddd0c744d83e023ad890c6976c0633ae4df8959  fr_FR-siwis-medium.onnx.json' | sha256sum -c -)
cp node_modules/onnxruntime-web/dist/ort-wasm{,-simd}.wasm "$D/runtime/"
cp ../phonemizer-source/out/phonemizer.{mjs,wasm,data} "$D/runtime/"
cp ../../docs/PIPER-THIRD-PARTY-NOTICES.txt "$D/THIRD-PARTY-NOTICES.txt"
for f in node_modules/onnxruntime-web/LICENSE* node_modules/onnxruntime-web/NOTICE*; do if [ -f "$f" ]; then cp "$f" "$D/licenses/onnxruntime-$(basename "$f")"; fi; done
cp ../phonemizer-source/out/provenance.txt "$D/licenses/phonemizer-provenance.txt"
# Corresponding-source candidate: unmodified pinned source trees, patches, adapter,
# JS worker, build recipe, exact toolchain and dependency lock. Never include personal data.
S=$(mktemp -d)
trap 'rm -rf "$S"' EXIT
mkdir -p "$S/upstream/espeak" "$S/upstream/phonemize" "$S/experiments/phonemizer-source" "$S/experiments/voice-lite-browser" "$S/docs"
git -C ../phonemizer-source/work/espeak archive HEAD | tar -x -C "$S/upstream/espeak"
git -C ../phonemizer-source/work/phonemize archive HEAD | tar -x -C "$S/upstream/phonemize"
cp ../phonemizer-source/{build.sh,driver.cpp,README.md} "$S/experiments/phonemizer-source/"
cp ../phonemizer-source/out/{espeak.patch,phonemize.patch,provenance.txt} "$S/"
cp {worker.js,build-integration.sh,vite.integration.config.js,package.json,package-lock.json} "$S/experiments/voice-lite-browser/"
cp ../../docs/{PIPER-THIRD-PARTY-NOTICES.txt,PIPER-SOURCE-OFFER.md} "$S/docs/"
mkdir -p "$S/licenses"
cp "$D"/licenses/* "$S/licenses/"
cp "$P/MODEL_CARD" "$S/licenses/SIWIS-MODEL_CARD"
(cd "$S"; find upstream -type f \( -iname "*license*" -o -iname "*copying*" -o -iname "*notice*" -o -iname "*copyright*" \) | LC_ALL=C sort > licenses/upstream-notice-inventory.txt)
cp "$S/licenses/upstream-notice-inventory.txt" "$D/licenses/upstream-notice-inventory.txt"
cp "$S/upstream/espeak/COPYING" "$D/licenses/espeak-GPL.txt"
tar -czf "$D/source/phonemizer-corresponding-source.tar.gz" -C "$S" .
sha256sum "$D/source/phonemizer-corresponding-source.tar.gz" | cut -d' ' -f1 > "$D/source/sha256.txt"
# Source download is available separately, not part of offline runtime installation.
node --input-type=module - "$D" <<'JS'
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
const dir=process.argv[2];const walk=(d,p='')=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name),p+e.name+'/'):[p+e.name]);
const files=walk(dir).filter(p=>!p.startsWith('source/')).map(p=>{const b=fs.readFileSync(path.join(dir,p));return {path:p,bytes:b.length,sha256:crypto.createHash('sha256').update(b).digest('hex')}});
if(files.some(f=>f.path.includes('piper_phonemize')))throw Error('Unverified legacy binary');
fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify({version:'piper-siwis-medium-pinned-v2',files}));console.log('PIPER_PACK_BYTES',files.reduce((n,f)=>n+f.bytes,0));
JS
