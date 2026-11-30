/* Voice experiment cache only. Never used by the production PWA. */
importScripts('/voice-assets.js');
const CACHE='journy-piper-experiment-v4',ASSETS=new Set(self.VOICE_ASSETS);
self.addEventListener('install',e=>e.waitUntil((async()=>{const cache=await caches.open(CACHE);for(const path of ASSETS){const r=await fetch(path,{cache:'no-store'});if(!r.ok)throw Error('Could not cache '+path);await cache.put(path,r)}await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(u.origin!==location.origin||e.request.method!=='GET'||!ASSETS.has(u.pathname))return;
 // Canonical static URLs only. Module-script and navigation requests carry different Accept/Origin
 // headers from the initial precache fetch; these immutable files are the same bytes.
 e.respondWith((async()=>{const c=await caches.open(CACHE);return await c.match(u.pathname,{ignoreVary:true})||fetch(e.request)})());
});
