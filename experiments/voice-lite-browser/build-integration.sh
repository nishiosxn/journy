#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
npm install --no-audit --no-fund
npx vite build --config vite.integration.config.js
D=../../dist/piper
P="$D/models/fr/fr_FR/siwis/medium"
mkdir -p "$P" "$D/runtime"
BASE=https://huggingface.co/rhasspy/piper-voices/resolve/c10ece1aade47bb51c153c893d14e5bf8e5b7117/fr/fr_FR/siwis/medium
for name in fr_FR-siwis-medium.onnx fr_FR-siwis-medium.onnx.json MODEL_CARD; do curl -fsSL --retry 2 "$BASE/$name" -o "$P/$name"; done
cp node_modules/onnxruntime-web/dist/ort-wasm{,-simd}.wasm "$D/runtime/"
cp node_modules/@diffusionstudio/piper-wasm/build/piper_phonemize.{wasm,data} "$D/runtime/"
# Full license compliance is a release gate; this fixture is for internal CI only.
node --input-type=module - "$D" <<'JS'
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
const dir=process.argv[2];const walk=(d,p='')=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name),p+e.name+'/'):[p+e.name]);
const files=walk(dir).map(p=>{const b=fs.readFileSync(path.join(dir,p));return {path:p,bytes:b.length,sha256:crypto.createHash('sha256').update(b).digest('hex')}});
fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify({version:'piper-siwis-medium-v1',files}));console.log('PIPER_PACK_BYTES',files.reduce((n,f)=>n+f.bytes,0));
JS
