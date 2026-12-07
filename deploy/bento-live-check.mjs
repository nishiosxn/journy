import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const expected={action:"verify-public-bento-only",rcSha:"d285ccf3a28c6acca973e962e669e4390c10a619",origin:"https://journy-v11-rc1-f2p2.onrender.com"};
assert.deepEqual(JSON.parse(readFileSync(process.argv[2],"utf8")),expected);
const origin=expected.origin;
const get=async u=>{assert.equal(new URL(u).origin,origin);const r=await fetch(u,{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(20000)});assert.equal(r.status,200);return r.text()};
const html=await get(origin),scripts=[...html.matchAll(/<script[^>]+src="([^"]+\.js)"[^>]*>/g)].map(m=>new URL(m[1],origin));
const css=[...html.matchAll(/<link[^>]+href="([^"]+\.css)"[^>]*>/g)].map(m=>new URL(m[1],origin));
assert.ok(scripts.length&&css.length);
const seen=new Set(),queue=scripts.slice();let js="";
while(queue.length&&seen.size<50){const u=queue.shift();if(u.origin!==origin||seen.has(u.href))continue;seen.add(u.href);const body=await get(u);js+=body;for(const m of body.matchAll(/["']((?:\.\/|\/assets\/)[^"'\s]+\.js)["']/g))queue.push(new URL(m[1],u));}
const styles=(await Promise.all(css.map(get))).join("\n");
for(const marker of ["bento-left","bento-clock","account-exit","Sortir de l’espace familial"])assert.ok(js.includes(marker),marker);
for(const marker of ["Manrope Variable",".bento-left",".account-dialog",".bento-nav"])assert.ok(styles.includes(marker),marker);
const fonts=[...styles.matchAll(/url\(["']?([^)"']+\.woff2)["']?\)/g)].map(m=>new URL(m[1],css[0]));
assert.ok(fonts.length,"No bundled webfont found");
const font=await fetch(fonts[0],{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});assert.equal(font.status,200);assert.ok((await font.arrayBuffer()).byteLength>1000);
console.log("PASS published Bento layout, streamlined account controls and self-hosted webfont assets");
console.log("PASS no private data submitted; no production write performed by asset checks");
