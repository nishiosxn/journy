/* Voice experiment cache only. Never used by the production PWA. */
importScripts('/voice-assets.js');
const CACHE='journy-piper-experiment-v3';
self.addEventListener('install',e=>e.waitUntil((async()=>{const cache=await caches.open(CACHE);for(const path of self.VOICE_ASSETS){const r=await fetch(path,{cache:'no-store'});if(!r.ok)throw Error('Could not cache '+path);await cache.put(path,r)}await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{if(new URL(e.request.url).origin!==location.origin||e.request.method!=='GET')return;e.respondWith((async()=>{const c=await caches.open(CACHE);return await c.match(e.request,{ignoreSearch:true})||fetch(e.request)})())});
