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
npm install --ignore-scripts --save-exact --no-audit --no-fund onnxruntime-web@1.18.0
mkdir -p public/voice public/sources
bash build-phonemizer-source.sh
# CPU WASM only. Keep both SIMD and non-SIMD and threaded/non-threaded
# variants; JSEP variants are for JS execution providers, not our CPU path.
cp node_modules/onnxruntime-web/dist/ort.min.js public/voice/
for asset in ort-wasm.wasm ort-wasm-simd.wasm ort-wasm-threaded.wasm ort-wasm-simd-threaded.wasm; do
  cp "node_modules/onnxruntime-web/dist/$asset" public/voice/
done
test -z "$(find public/voice -name '*.jsep.wasm' -print -quit)"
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
# Capture the exact installed npm package's metadata and release notices. Do not
# substitute current main-branch notices for the binary's corresponding release.
cp node_modules/onnxruntime-web/package.json public/sources/onnx-web-package.json
find node_modules/onnxruntime-web -type f \( -iname '*notice*' -o -iname '*license*' \) -print | tee public/sources/onnx-web-notice-files.txt
mkdir -p public/sources/onnx-web-notices
while IFS= read -r f; do
  relative="${f#node_modules/onnxruntime-web/}"
  mkdir -p "public/sources/onnx-web-notices/$(dirname "$relative")"
  cp "$f" "public/sources/onnx-web-notices/$relative"
done < public/sources/onnx-web-notice-files.txt
npm view onnxruntime-web@1.18.0 --json > public/sources/onnx-web-registry.json
githead="$(node -p "require('./public/sources/onnx-web-registry.json').gitHead || ''")"
revision=v1.18.0
if [[ "$githead" =~ ^[0-9a-f]{40}$ ]]; then revision="$githead"; fi
# The installed npm distribution is used only to compute exact reference hashes.
# ONNX binaries are fetched directly by the user's browser from the versioned npm CDN;
# never serve those binaries from Journy. Preserve upstream license metadata and links.
printf 'ONNX Runtime Web 1.18.0, declared MIT. Reference: https://www.npmjs.com/package/onnxruntime-web/v/1.18.0 . Direct asset delivery: https://cdn.jsdelivr.net/npm/onnxruntime-web@1.18.0/dist/ . Exact third-party notice evidence is still incomplete.\n' > public/sources/ONNX-PROVENANCE.txt
printf 'REVIEW_REQUIRED: direct upstream runtime downloads remove local ONNX binary hosting, not all potential license obligations; GPL separation/source delivery and CDN terms still require review. TEST ONLY; no redistribution.\n' > public/sources/REDISTRIBUTION-GATE.txt
test "${JOURNY_COMPANION_TEST_ONLY:-0}" = 1 || { echo 'Redistribution review is not complete. Refusing public packaging.' >&2; exit 1; }
# Corresponding source of the companion, independent from Journy's existing license.
tar -czf public/sources/companion-source.tar.gz -C "$ROOT" companion
cp "$ROOT/companion/NOTICE.html" public/sources/
python - <<'PY'
from pathlib import Path
import hashlib,json
root=Path('public')
paths=[root/'voice-worker.js']+sorted((root/'voice').glob('*'))
files=[dict(path=str(p.relative_to(root)),bytes=p.stat().st_size,sha256=hashlib.sha256(p.read_bytes()).hexdigest()) for p in paths]
remote={'ort.min.js','ort-wasm.wasm','ort-wasm-simd.wasm','ort-wasm-threaded.wasm','ort-wasm-simd-threaded.wasm'}
for f in files:
    name=Path(f['path']).name
    if name in remote:
        f['url']='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.18.0/dist/'+name
        (root/f['path']).unlink()
assert sum('url' in f for f in files)==5
print('UPSTREAM_DIRECT_BYTES',sum(f['bytes'] for f in files if 'url' in f))
print('HOSTED_VOICE_BYTES',sum(f['bytes'] for f in files if 'url' not in f))
version=hashlib.sha256(json.dumps(files,sort_keys=True).encode()).hexdigest()
(root/'pack.json').write_text(json.dumps(dict(version=version,files=files)))
print('OPTIONAL_VOICE_BYTES',sum(f['bytes'] for f in files), 'FILES', len(files))
PY
mkdir -p "$ROOT/dist/voice-companion"
cp -a public/. "$ROOT/dist/voice-companion/"
