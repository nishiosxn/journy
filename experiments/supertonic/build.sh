#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p dist/voice/onnx dist/voice/voice_styles
cp index.html app.js sw.js style.css LICENSE-SUPERTONE-CODE.txt dist/
# Pinned upstream archive revision from official browser README.
model=https://huggingface.co/supertone-oss-archive/supertonic-3/resolve/aafc6e32416a594460b32413efc49d7fe4ce6d46
for f in onnx/tts.json onnx/unicode_indexer.json onnx/duration_predictor.onnx onnx/text_encoder.onnx onnx/vector_estimator.onnx onnx/vocoder.onnx voice_styles/F1.json voice_styles/M1.json; do
 curl -fL --retry 2 --max-time 240 "$model/$f" -o "dist/voice/$f"
done
curl -fL --retry 2 --max-time 60 "$model/LICENSE" -o dist/MODEL-LICENSE.txt
grep -i 'Open RAIL-M' dist/MODEL-LICENSE.txt
# Same CPU WASM runtime tested in Journy's previous voice prototypes.
npm init -y >/dev/null
npm install --ignore-scripts --save-exact --no-audit --no-fund onnxruntime-web@1.18.0
for f in ort.min.js ort-wasm.wasm ort-wasm-simd.wasm ort-wasm-threaded.wasm ort-wasm-simd-threaded.wasm; do cp "node_modules/onnxruntime-web/dist/$f" "dist/voice/$f"; done
# Official MIT helper adapted for classic worker using the local CPU runtime.
{ printf '/* Adapted from Supertone Inc. MIT; see LICENSE-SUPERTONE-CODE.txt. */\nimportScripts("./voice/ort.min.js");\nort.env.wasm.numThreads=1; ort.env.wasm.wasmPaths="./voice/";\n'; sed 's/^import \* as ort from .*$//;s/^export //' helper.js; cat worker-tail.js; } > dist/voice-worker.js
python - <<'PY'
from pathlib import Path
import hashlib,json
r=Path('dist'); paths=[r/'voice-worker.js']+sorted(p for p in (r/'voice').rglob('*') if p.is_file())
files=[dict(path=str(p.relative_to(r)),bytes=p.stat().st_size,sha256=hashlib.sha256(p.read_bytes()).hexdigest()) for p in paths]
(r/'pack.json').write_text(json.dumps(dict(version=hashlib.sha256(json.dumps(files,sort_keys=True).encode()).hexdigest(),files=files)))
print('SUPERTONIC_PACK_BYTES',sum(x['bytes'] for x in files))
PY
