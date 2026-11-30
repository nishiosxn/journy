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
# If the upstream GitHub endpoint is not available, obtain the same version's
# official Microsoft Python distribution notices as audit evidence only.
if curl -fsSL --retry 1 --max-time 30 "https://raw.githubusercontent.com/microsoft/onnxruntime/$revision/LICENSE" -o public/sources/ONNX-LICENSE &&
   curl -fsSL --retry 1 --max-time 30 "https://raw.githubusercontent.com/microsoft/onnxruntime/$revision/ThirdPartyNotices.txt" -o public/sources/ONNX-ThirdPartyNotices.txt; then
  printf 'Upstream revision %s; review web-specific binary and third-party coverage.\n' "$revision" > public/sources/ONNX-PROVENANCE.txt
else
  rm -f public/sources/ONNX-LICENSE public/sources/ONNX-ThirdPartyNotices.txt
  mkdir -p wheels
  python -m pip download --only-binary=:all: --no-deps --dest wheels onnxruntime==1.18.0
  python - <<'PY'
from pathlib import Path
import zipfile,hashlib
wheels=list(Path('wheels').glob('onnxruntime-1.18.0-*.whl'))
assert len(wheels)==1,wheels
wheel=wheels[0]; out=Path('public/sources')
with zipfile.ZipFile(wheel) as z:
    for label,filename in [('ONNX-LICENSE','license'),('ONNX-ThirdPartyNotices.txt','thirdpartynotices.txt')]:
        found=[n for n in z.namelist() if n.rsplit('/',1)[-1].lower() in (filename,filename+'.txt')]
        assert found, (label,z.namelist()[:40])
        (out/label).write_bytes(z.read(found[0]))
(out/'ONNX-PROVENANCE.txt').write_text('Audit evidence only: same version official Microsoft PyPI wheel '+wheel.name+' SHA256 '+hashlib.sha256(wheel.read_bytes()).hexdigest()+'. Native-package notices are not proof of complete web-binary notices. Web coverage and distribution rights still require review.\n')
PY
fi
grep -F 'MIT License' public/sources/ONNX-LICENSE
grep -Fi 'Microsoft Corporation' public/sources/ONNX-LICENSE
test -s public/sources/ONNX-ThirdPartyNotices.txt
printf 'REVIEW_REQUIRED: exact web-binary notice coverage and GPL combination still require approval. TEST ONLY; no redistribution.\n' > public/sources/REDISTRIBUTION-GATE.txt
# Technical builds are allowed in private CI; production packaging remains blocked.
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
version=hashlib.sha256(json.dumps(files,sort_keys=True).encode()).hexdigest()
(root/'pack.json').write_text(json.dumps(dict(version=version,files=files)))
print('OPTIONAL_VOICE_BYTES',sum(f['bytes'] for f in files), 'FILES', len(files))
PY
mkdir -p "$ROOT/dist/voice-companion"
cp -a public/. "$ROOT/dist/voice-companion/"
