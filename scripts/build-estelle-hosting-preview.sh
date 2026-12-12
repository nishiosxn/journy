#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
SHA=eda62b6b66db967915ce36686832c0019ee3a673
# Only compile the code already validated by CI 48990223103.
# Refuse any changes outside this hosting wrapper and documentation.
if ! git cat-file -e "$SHA^{commit}" 2>/dev/null; then git fetch --depth=1 origin "$SHA"; fi
git diff --exit-code "$SHA" HEAD -- . ':!docs/**' ':!netlify.toml' ':!scripts/build-estelle-hosting-preview.sh' ':!.github/workflows/estelle-hosting-package.yml'
test ! -e .env.local && test ! -e .env.production && test ! -e .env
export VITE_JOURNY_SYNC_PREVIEW=false VITE_JOURNY_LOCAL_TEST=false VITE_CONVEX_URL='' JOURNY_RC_SHA="$SHA"
npm ci --no-audit --no-fund
npm run build
bash experiments/pocket-tts-fr/build-integration.sh
test ! -d dist/piper
test -s dist/pocket/THIRD-PARTY-NOTICES.txt
test -s dist/pocket/licenses/onnxruntime-upstream-LICENSE.txt
test -s dist/pocket/licenses/onnxruntime-upstream-ThirdPartyNotices.txt
node --input-type=module -e "import fs from 'node:fs';const r=JSON.parse(fs.readFileSync('dist/release.json'));const m=JSON.parse(fs.readFileSync('dist/manifest.webmanifest'));if(r.revision!==process.env.JOURNY_RC_SHA||m.display!=='fullscreen'||m.id!=='./?channel=estelle-tablet-test')process.exit(1);"
printf 'User-agent: *\nDisallow: /\n' > dist/robots.txt
node scripts/build-pwa.mjs
du -sh dist
echo 'READY: isolated demonstration; no deployment performed by this script.'
