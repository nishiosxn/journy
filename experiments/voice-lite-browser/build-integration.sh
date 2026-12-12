#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [ -f package-lock.json ]; then npm ci --no-audit --no-fund; else npm install --no-audit --no-fund; fi
npx vite build --config vite.integration.config.js
D=../../dist/piper
P="$D/models/fr/fr_FR/siwis/medium"
mkdir -p "$P" "$D/runtime"
BASE=https://huggingface.co/rhasspy/piper-voices/resolve/c10ece1aade47bb51c153c893d14e5bf8e5b7117/fr/fr_FR/siwis/medium
for name in fr_FR-siwis-medium.onnx fr_FR-siwis-medium.onnx.json MODEL_CARD; do curl -fsSL --retry 2 "$BASE/$name" -o "$P/$name"; done
cp node_modules/onnxruntime-web/dist/ort-wasm{,-simd}.wasm "$D/runtime/"
cp node_modules/@diffusionstudio/piper-wasm/build/piper_phonemize.{wasm,data} "$D/runtime/"
# Preserve model attribution and exact package license notices. No public distribution.
cp ../../docs/PIPER-THIRD-PARTY-NOTICES.txt "$D/THIRD-PARTY-NOTICES.txt"
mkdir -p "$D/licenses"
for pkg in @mintplex-labs/piper-tts-web @diffusionstudio/piper-wasm onnxruntime-web; do
  dir="node_modules/$pkg"; name="$(basename "$pkg")"
  for f in "$dir"/LICENSE* "$dir"/NOTICE*; do
    if [ -f "$f" ]; then cp "$f" "$D/licenses/$name-$(basename "$f")"; fi
  done
  npm view "$pkg@$(node -p "require('./$dir/package.json').version")" version gitHead repository dist.integrity license --json > "$D/licenses/$name-npm-metadata.json"
done
cp package-lock.json "$D/licenses/npm-lock.json"
# Full license compliance is a release gate; this fixture is for internal/private use only.
node --input-type=module - "$D" <<'JS'
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
const dir=process.argv[2];const walk=(d,p='')=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name),p+e.name+'/'):[p+e.name]);
const files=walk(dir).map(p=>{const b=fs.readFileSync(path.join(dir,p));return {path:p,bytes:b.length,sha256:crypto.createHash('sha256').update(b).digest('hex')}});
fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify({version:'piper-siwis-medium-v1',files}));console.log('PIPER_PACK_BYTES',files.reduce((n,f)=>n+f.bytes,0));
JS
