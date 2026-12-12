#!/usr/bin/env bash
# Run from a fresh experiment/voice-lite checkout in Git Bash or macOS/Linux.
set -euo pipefail
cd "$(dirname "$0")/.."
IP="${1:-}"
[[ -n "$IP" ]] || { echo "Usage: bash scripts/prepare-piper-preview.sh 192.168.x.x"; exit 1; }
command -v mkcert >/dev/null || { echo "Install mkcert yourself first: https://github.com/FiloSottile/mkcert"; exit 1; }
# Never use a production working copy, credentials, or config.
if [ -e .env.local ] || [ -e .env.production ] || [ -e .env ]; then echo "Refusing local env files. Use a fresh clone."; exit 1; fi
if [[ "$(git branch --show-current)" != experiment/voice-lite && "$(git branch --show-current)" != work/piper-pinned-integration ]]; then echo "Refusing non-experimental branch."; exit 1; fi
export VITE_JOURNY_SYNC_PREVIEW=false VITE_JOURNY_LOCAL_TEST=false VITE_CONVEX_URL=""
command -v emcc >/dev/null || { echo 'Activate emsdk 3.1.47 first (Linux/WSL recommended)'; exit 1; }
npm ci --no-audit --no-fund
npm run build
bash experiments/voice-lite-browser/build-integration.sh
node --input-type=module <<'JS'
import fs from 'node:fs';
const m=JSON.parse(fs.readFileSync('dist/manifest.webmanifest','utf8'));m.name='Journy Voix - Test local';m.short_name='Journy Test';m.id='./';fs.writeFileSync('dist/manifest.webmanifest',JSON.stringify(m));
const f='dist/index.html';fs.writeFileSync(f,fs.readFileSync(f,'utf8').replace('Journy — V1.1 RC1','Journy Voix — Test local').replace('content="Journy V1.1"','content="Journy Test"'));
JS
node scripts/build-pwa.mjs
# Keep certificate and private key outside dist and never commit or transfer private keys.
certdir="$(mktemp -d)"
trap 'rm -rf "$certdir"' EXIT
mkcert -cert-file "$certdir/cert.pem" -key-file "$certdir/key.pem" "$IP"
echo "Public CA certificate: $(mkcert -CAROOT)/rootCA.pem"
echo "Install only this PUBLIC certificate on your test tablet, then trust it temporarily. Never transfer rootCA-key.pem."
echo "Allow port 8443 on PRIVATE firewall profile only if necessary. No port forwarding."
node scripts/serve-piper-preview.mjs "$IP" "$certdir/cert.pem" "$certdir/key.pem"
