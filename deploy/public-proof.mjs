import assert from 'node:assert/strict';
const origin='https://journy-v11-rc1-f2p2.onrender.com/';
const expected=process.argv[2];assert.match(expected,/^[a-f0-9]{40}$/);
const get=async path=>{const u=new URL(path,origin);assert.equal(u.origin,new URL(origin).origin);const r=await fetch(u,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000)});assert.equal(r.status,200,path);return r};
const rel=await get('release.json?check='+Date.now());assert.equal((await rel.json()).revision,expected);
const sw=await get('sw.js?check='+Date.now()),code=await sw.text();
const version=code.match(/const CACHE='journy-beta-shell-([a-f0-9]{20})'/)?.[1];assert.ok(version);
assert.ok(code.includes('SKIP_WAITING')&&code.includes('clients.claim()')&&code.includes("release.json"));
const files=JSON.parse(code.match(/const FILES=(\[[^\n]*\]);/)?.[1]??'null');assert.ok(Array.isArray(files)&&files.includes('index.html')&&files.includes('release.json'));
const html=await (await get('index.html')).text();
const manifestPath=html.match(/<link[^>]*rel=["']manifest["'][^>]*href=["']([^"']+)["']/i)?.[1]??html.match(/<link[^>]*href=["']([^"']+)["'][^>]*rel=["']manifest["']/i)?.[1];
assert.ok(manifestPath,'manifest reference missing');const manifest=await (await get(manifestPath)).json();
assert.ok(manifest.start_url&&manifest.display);
const js=files.filter(f=>/^assets\/index-.*\.js$/.test(f));assert.equal(js.length,1);
const bundle=await (await get(js[0])).text();assert.ok(bundle.includes(expected));assert.ok(bundle.includes('SKIP_WAITING')&&bundle.includes('release.json'));
for(const f of files){if(f===js[0])continue;const r=await get(f);await r.arrayBuffer();}
console.log('PASS production release.json exact commit, bundle identity, manifest and all '+files.length+' shell assets HTTP 200; service-worker cache '+version+' and update handler present');
