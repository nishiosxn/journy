#!/usr/bin/env bash
# Builds ONLY the independent optional companion. Never called by normal Journy build.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
cp -a "$ROOT/companion/public" "$STAGE/"
cp "$ROOT/companion/build-phonemizer-source.sh" "$STAGE/"
cp "$ROOT/companion/LICENSE.md" "$STAGE/"
cd "$STAGE"
npm init -y >/dev/null
npm install --save-exact --no-audit --no-fund onnxruntime-web@1.18.0
mkdir -p public/voice public/sources
bash build-phonemizer-source.sh
cp node_modules/onnxruntime-web/dist/ort.min.js node_modules/onnxruntime-web/dist/ort-wasm*.wasm public/voice/
model=https://huggingface.co/rhasspy/piper-voices/resolve/main/fr/fr_FR/siwis/medium
curl -fsSL --retry 2 --max-time 100 "$model/fr_FR-siwis-medium.onnx" -o public/voice/fr_FR-siwis-medium.onnx
curl -fsSL --retry 2 --max-time 30 "$model/fr_FR-siwis-medium.onnx.json" -o public/voice/fr_FR-siwis-medium.onnx.json
curl -fsSL --retry 2 --max-time 30 "$model/MODEL_CARD" -o public/sources/MODEL_CARD
echo "b1d946fd68d0347155fa59bce0a018924abbef3c1561181db45ca463d83963ef  public/voice/fr_FR-siwis-medium.onnx" | sha256sum -c -
echo "3b3efdbcdcae930c40d8255527170ec5c87bf05e510b67f53d75fd028df40f43  public/voice/fr_FR-siwis-medium.onnx.json" | sha256sum -c -
grep -Ei 'CC.BY.4.0|creativecommons.org/licenses/by/4.0' public/sources/MODEL_CARD
cp -a source-evidence/. public/sources/
cp LICENSE.md public/sources/COMPANION-GPL.md
cp package-lock.json public/sources/onnx-package-lock.json
# The npm package omits LICENSE. Obtain the exact upstream release's text.
curl -fsSL --retry 2 --max-time 60 https://raw.githubusercontent.com/microsoft/onnxruntime/v1.18.0/LICENSE -o public/sources/ONNX-LICENSE
grep -F 'MIT License' public/sources/ONNX-LICENSE
grep -Fi 'Microsoft Corporation' public/sources/ONNX-LICENSE
find node_modules/onnxruntime-web -maxdepth 2 -iname '*notice*' -type f -exec cp {} public/sources/ \;
curl -fsSL --retry 2 --max-time 60 https://raw.githubusercontent.com/microsoft/onnxruntime/v1.18.0/ThirdPartyNotices.txt -o public/sources/ONNX-ThirdPartyNotices.txt
# Corresponding source of the companion, independent from Journy's existing license.
tar -czf public/sources/companion-source.tar.gz -C "$ROOT" companion
cp "$ROOT/companion/NOTICE.html" public/sources/
python - <<'PY'
from pathlib import Path
import hashlib,json
root=Path('public')
paths=[root/'voice-worker.js']+sorted((root/'voice').glob('*'))
files=[dict(path=str(p.relative_to(root)),bytes=p.stat().st_size,sha256=hashlib.sha256(p.read_bytes()).hexdigest()) for p in paths]
version=hashlib.sha256(json.dumps(files,sort_keys=True).encode()).hexdigest()
(root/'pack.json').write_text(json.dumps(dict(version=version,files=files)))
print('OPTIONAL_VOICE_BYTES',sum(f['bytes'] for f in files), 'FILES', len(files))
PY
mkdir -p "$ROOT/dist/voice-companion"
cp -a public/. "$ROOT/dist/voice-companion/"
