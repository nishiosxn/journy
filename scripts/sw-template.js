const CACHE='journy-shell-__CACHE_VERSION__';
const FILES=__PRECACHE_FILES__;
const root=new URL(self.registration.scope);
const shell=new URL('index.html',root).href;
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(FILES.map(f=>new Request(new URL(f,root),{cache:'reload'})));})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('journy-shell-')&&key!==CACHE)await caches.delete(key);await self.clients.claim();})()));
self.addEventListener('message',event=>{if(event.data?.type==='SKIP_WAITING')self.skipWaiting();});
self.addEventListener('fetch',event=>{const req=event.request,u=new URL(req.url);if(req.method!=='GET'||u.origin!==root.origin||!u.pathname.startsWith(root.pathname))return;
 if(req.mode==='navigate'){event.respondWith((async()=>{const cache=await caches.open(CACHE);return (await cache.match(shell))||fetch(req);})());return;}
 const allowed=FILES.some(f=>new URL(f,root).pathname===u.pathname);if(!allowed)return;
 event.respondWith((async()=>{const cache=await caches.open(CACHE);return (await cache.match(u.origin+u.pathname))||fetch(req);})());
});
