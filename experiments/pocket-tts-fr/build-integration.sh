#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
D="$PWD/dist/pocket"
mkdir -p "$D/runtime" "$D/voices" "$D/licenses"
B=https://huggingface.co/Vincweb/pocket-tts-french-onnx/resolve/84541283b060685dbc7f9f9d8066f4b00235820c
for f in README.md manifest.json tokenizer.json text_embeddings.f16 flow_lm_main_int8.onnx flow_lm_flow_int8.onnx mimi_decoder_int8.onnx voices/estelle.f16; do
  curl -fsSL --retry 2 --max-time 120 "$B/$f" -o "$D/$f"
done
(cd "$D"; sha256sum -c <<'HASH'
1e1ff9ffe57fd91b9306817acfe7007f356750ffbd4b9e381fa13b4574c33374  README.md
edee960ed0d3783bc31c9d3ae182884562193d78bbc3ab28fefa23bd2949e0e4  flow_lm_flow_int8.onnx
fbdafb5f3f004565114aca628ebf96c4c5c6e861d953f293351c2c585fbc211f  flow_lm_main_int8.onnx
feeefe94c2accd81f4f4d87901dc0fe2d318bab5c073ff4fd38bed1b6aa584d8  manifest.json
b7fd081d6ee991521553a32ffc19981bc40a68042c3219cd1b6845c983c84e21  mimi_decoder_int8.onnx
00cbfe5ea0e0a93689e07917750cc99193af02800e35190333dbbcef50a6d2af  text_embeddings.f16
6211acffe9cb95172f71f0051f18e26ea305b2b32ea00b331ee976551c70887f  tokenizer.json
24b8fed0f9b0b959960c05008b77c1df7d436bd269121dc235b1cc8bd48b26f1  voices/estelle.f16
HASH
)
npm ci --prefix experiments/voice-lite-browser --ignore-scripts --no-audit --no-fund
R="$PWD/experiments/voice-lite-browser/node_modules"
cp "$R"/onnxruntime-web/dist/ort-wasm{,-simd}.wasm "$D/runtime/"
T="$(mktemp -d)"
trap 'rm -rf "$T"' EXIT
npm install --prefix "$T" --ignore-scripts --no-audit --no-fund --save-exact @huggingface/tokenizers@0.1.3
(cd "$T"; node -e "const p=require('./node_modules/@huggingface/tokenizers/package.json');if(p.version!=='0.1.3'||p.license!=='Apache-2.0')process.exit(1)"; printf '%s\n' "export {Tokenizer} from '@huggingface/tokenizers';" > entry.mjs)
"$R/.bin/esbuild" "$T/entry.mjs" --bundle --platform=browser --format=esm --outfile="$D/runtime/tokenizer.mjs"
# Build ORT as an ES module for the dedicated worker. Do not copy any Piper package or binary.
printf '%s\n' "import * as ort from 'onnxruntime-web'; globalThis.ort=ort;" > "$T/ort-entry.mjs"
ln -s "$R/onnxruntime-web" "$T/node_modules/onnxruntime-web"
"$R/.bin/esbuild" "$T/ort-entry.mjs" --bundle --platform=browser --format=esm --outfile="$D/runtime/ort.mjs"
cp "$T/package-lock.json" "$D/licenses/tokenizer-lock.json"
npm view onnxruntime-web@1.18.0 version gitHead repository dist.integrity license --json > "$D/licenses/onnxruntime-npm-metadata.json"
npm view @huggingface/tokenizers@0.1.3 version gitHead repository dist.integrity license --json > "$D/licenses/tokenizer-npm-metadata.json"
for pair in "$R/onnxruntime-web:onnxruntime" "$T/node_modules/@huggingface/tokenizers:tokenizer"; do
  dir="${pair%:*}"; name="${pair##*:}"; found=0
  for f in "$dir"/LICENSE* "$dir"/NOTICE* "$dir"/ThirdPartyNotices*; do
    if [ -f "$f" ]; then cp "$f" "$D/licenses/$name-$(basename "$f")"; found=1; fi
  done
  if [ "$name" = onnxruntime ]; then
    # npm package omits the notices; obtain them from the exact upstream release.
    curl -fsSL --retry 2 https://raw.githubusercontent.com/microsoft/onnxruntime/v1.18.0/LICENSE -o "$D/licenses/onnxruntime-upstream-LICENSE.txt"
    curl -fsSL --retry 2 https://raw.githubusercontent.com/microsoft/onnxruntime/v1.18.0/ThirdPartyNotices.txt -o "$D/licenses/onnxruntime-upstream-ThirdPartyNotices.txt"
    grep -qi 'MIT License' "$D/licenses/onnxruntime-upstream-LICENSE.txt"
    test -s "$D/licenses/onnxruntime-upstream-ThirdPartyNotices.txt"
  elif [ "$found" = 0 ]; then
    REV="$(npm view @huggingface/tokenizers@0.1.3 gitHead)"
    [[ "$REV" =~ ^[a-f0-9]{40}$ ]] || { echo "Missing tokenizer source revision"; exit 1; }
    curl -fsSL --retry 2 "https://raw.githubusercontent.com/huggingface/tokenizers.js/$REV/LICENSE" -o "$D/licenses/tokenizer-upstream-LICENSE.txt"
    grep -qi 'Apache License' "$D/licenses/tokenizer-upstream-LICENSE.txt"
  fi
done
cp experiments/pocket-tts-fr/{synthesis.js,worker.js} "$D/"
cp docs/POCKET-THIRD-PARTY-NOTICES.txt "$D/THIRD-PARTY-NOTICES.txt"
node --input-type=module - "$D" <<'JS'
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
const dir=process.argv[2];const walk=(d,p='')=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name),p+e.name+'/'):[p+e.name]);
const files=walk(dir).filter(p=>p!=='pack.json').sort().map(p=>{const b=fs.readFileSync(path.join(dir,p));return {path:p,bytes:b.length,sha256:crypto.createHash('sha256').update(b).digest('hex')}});
if(files.some(f=>/piper|phonemizer|espeak/i.test(f.path)))throw Error('Unexpected GPL pack asset');
fs.writeFileSync(path.join(dir,'pack.json'),JSON.stringify({version:'pocket-estelle-v1',files}));console.log('POCKET_PACK_BYTES',files.reduce((n,f)=>n+f.bytes,0));
JS
