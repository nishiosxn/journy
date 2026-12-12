#!/usr/bin/env bash
# Deployment wrapper only. Build the exact previously validated application.
set -euo pipefail
BASE=eda62b6b66db967915ce36686832c0019ee3a673
ROOT="$(pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
curl -fsSL --retry 2 --max-time 120 "https://codeload.github.com/nishiosxn/journy/tar.gz/$BASE" -o "$TMP/source.tar.gz"
tar -xzf "$TMP/source.tar.gz" -C "$TMP"
cd "$TMP/journy-$BASE"
test ! -e .env.local && test ! -e .env.production && test ! -e .env
export VITE_JOURNY_SYNC_PREVIEW=false VITE_JOURNY_LOCAL_TEST=false VITE_CONVEX_URL='' JOURNY_RC_SHA="$BASE"
npm ci --no-audit --no-fund
npm run build
bash experiments/pocket-tts-fr/build-integration.sh
test ! -d dist/piper
test -s dist/pocket/THIRD-PARTY-NOTICES.txt
test -s dist/pocket/licenses/onnxruntime-upstream-LICENSE.txt
test -s dist/pocket/licenses/onnxruntime-upstream-ThirdPartyNotices.txt
node --input-type=module <<'JS'
import fs from 'node:fs'; import path from 'node:path'; import {createHash} from 'node:crypto';
const release=JSON.parse(fs.readFileSync('dist/release.json')), manifest=JSON.parse(fs.readFileSync('dist/manifest.webmanifest')),pack=JSON.parse(fs.readFileSync('dist/pocket/pack.json'));
if(release.revision!==process.env.JOURNY_RC_SHA||manifest.display!=='fullscreen'||manifest.id!=='./?channel=estelle-tablet-test'||pack.version!=='pocket-estelle-v1')throw Error('Incorrect preview build');
for(const f of pack.files){const b=fs.readFileSync(path.join('dist/pocket',f.path));if(b.length!==f.bytes||createHash('sha256').update(b).digest('hex')!==f.sha256)throw Error('Invalid pack asset '+f.path)}
const max=pack.files.reduce((a,b)=>a.bytes>b.bytes?a:b); console.log('PREVIEW_LARGEST_PACK_FILE',JSON.stringify(max));if(max.bytes>=100000000)throw Error('Static asset exceeds 100 MB');
JS
printf 'User-agent: *\nDisallow: /\n' > dist/robots.txt
node scripts/build-pwa.mjs
mkdir -p "$ROOT/estelle-preview-output"
cp -R dist/. "$ROOT/estelle-preview-output/"
echo "PACKAGED_PREVIEW_REVISION $BASE"
