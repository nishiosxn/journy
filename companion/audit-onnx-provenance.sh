#!/usr/bin/env bash
# Evidence only, never produce a deployable pack or lift the redistribution gate.
set -euo pipefail
out="$PWD/onnx-provenance-report"
mkdir -p "$out"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cd "$tmp"
npm view onnxruntime-web@1.18.0 --json > "$out/registry.json"
npm pack onnxruntime-web@1.18.0 --ignore-scripts --json > "$out/npm-pack.json"
tar -xzf onnxruntime-web-1.18.0.tgz
sha256sum onnxruntime-web-1.18.0.tgz > "$out/npm-tarball.sha256"
cp package/package.json "$out/package.json"
find package -type f \( -iname '*license*' -o -iname '*notice*' -o -iname '*copyright*' \) | sort > "$out/npm-notice-paths.txt"
for f in ort.min.js ort-wasm.wasm ort-wasm-simd.wasm ort-wasm-threaded.wasm ort-wasm-simd-threaded.wasm; do sha256sum "package/dist/$f"; done > "$out/runtime-assets.sha256"
# Capture npm JS license comments and build provenance from the installed package.
python - "$out" <<'PY'
from pathlib import Path
import sys,re
o=Path(sys.argv[1])
p=Path('package/dist/ort.min.js')
s=p.read_text(errors='replace')
comments=[m.group(0) for m in re.finditer(r'/\*[\s\S]*?\*/',s) if re.search(r'license|copyright|@preserve|SPDX',m.group(0),re.I)]
(o/'bundled-js-notices.txt').write_text('\n\n'.join(comments))
PY
# Fetch the immutable release tag directly, independently of the raw CDN.
git init -q upstream
git -C upstream remote add origin https://github.com/microsoft/onnxruntime.git
if timeout 120 git -C upstream fetch --no-tags --depth=1 origin refs/tags/v1.18.0 2>"$out/git-fetch.log"; then
  git -C upstream rev-parse FETCH_HEAD^{commit} > "$out/upstream-commit.txt"
  git -C upstream ls-tree -r --name-only FETCH_HEAD > "$out/upstream-tree.txt"
  git -C upstream show FETCH_HEAD:LICENSE > "$out/upstream-LICENSE"
  git -C upstream show FETCH_HEAD:ThirdPartyNotices.txt > "$out/upstream-ThirdPartyNotices.txt"
  git -C upstream show FETCH_HEAD:js/web/package.json > "$out/upstream-web-package.json"
  git -C upstream show FETCH_HEAD:cmake/deps.txt > "$out/upstream-cmake-deps.txt" || true
  git -C upstream show FETCH_HEAD:.gitmodules > "$out/upstream-gitmodules.txt" || true
  grep -Ei '(^|/)(license|copying|notice|thirdpartynotices)(\.|$)' "$out/upstream-tree.txt" > "$out/upstream-notice-paths.txt" || true
  printf 'Exact release tag obtained; verify package correspondence and Web build dependency coverage.\n' > "$out/result.txt"
else
  printf 'Exact release tag fetch failed; no corresponding upstream notices established.\n' > "$out/result.txt"
fi
cat "$out/result.txt"
# Inventory JS transitive license documents without executing dependency scripts.
mkdir dep-audit; cd dep-audit; npm init -y >/dev/null
npm install --ignore-scripts --save-exact --no-audit --no-fund onnxruntime-web@1.18.0
cp package-lock.json "$out/js-package-lock.json"
npm ls --all --json > "$out/js-dependency-tree.json"
python - "$out" <<'PY'
from pathlib import Path
import json,shutil,sys
out=Path(sys.argv[1]); dest=out/'dependency-notices'; dest.mkdir()
inventory=[]
for p in Path('node_modules').rglob('package.json'):
    if p.parent.name.startswith('.'):continue
    try:d=json.loads(p.read_text())
    except Exception:continue
    if not d.get('name') or not d.get('version'):continue
    notices=[]
    for f in p.parent.iterdir():
        if f.is_file() and f.name.lower().startswith(('license','licence','notice','copying','copyright')):
            target=dest/(d['name'].replace('/','_').replace('@','')+'-'+d['version'])/f.name
            target.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(f,target);notices.append(str(target.relative_to(out)))
    inventory.append(dict(name=d['name'],version=d['version'],license=d.get('license'),notices=notices))
(out/'js-license-inventory.json').write_text(json.dumps(inventory,indent=2))
PY
printf 'REVIEW_REQUIRED: This is evidence only. A matching release tag and dependency inventory do not prove all embedded WASM notices or GPL separation.\n' > "$out/REDISTRIBUTION-GATE.txt"
