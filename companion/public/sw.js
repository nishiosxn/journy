/* SPDX-License-Identifier: GPL-3.0-or-later */
const root=new URL(self.registration.scope);
const SHELL='journy-voice-companion-shell-v1',VOICE='journy-voice-companion-pack-v1';
const shell=['index.html','app.js','style.css','pack.json'].map(p=>new URL(p,root).href);
self.addEventListener('install',e=>e.waitUntil((async()=>{const cache=await caches.open(SHELL);await cache.addAll(shell);await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==root.origin||!u.pathname.startsWith(root.pathname))return;
 const canonical=u.origin+u.pathname;
 if(shell.includes(canonical)){e.respondWith((async()=>{const c=await caches.open(SHELL);return await c.match(canonical,{ignoreVary:true})||fetch(e.request)})());return}
 if(u.pathname.startsWith(new URL('voice/',root).pathname)||u.pathname===new URL('voice-worker.js',root).pathname){e.respondWith((async()=>{const c=await caches.open(VOICE);return await c.match(canonical,{ignoreVary:true})||fetch(e.request)})())}
});
