const CACHE='journy-beta-shell-__CACHE_VERSION__';
const FILES=__PRECACHE_FILES__;
const root=new URL(self.registration.scope);
const shell=new URL('index.html',root).href;
const urls=new Set(FILES.map(f=>new URL(f,root).href));
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 try{
  await cache.addAll([...urls].map(url=>new Request(url,{credentials:'same-origin',cache:'reload'})));
  const response=await cache.match(shell);
  if(!response||!response.ok)throw Error('Missing app shell');
  await cache.put(root.href,response.clone());
 }catch(e){await caches.delete(CACHE);throw e;}
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('journy-beta-shell-')&&key!==CACHE)await caches.delete(key);await self.clients.claim();})()));
self.addEventListener('message',event=>{if(event.data?.type==='SKIP_WAITING')event.waitUntil(self.skipWaiting());});
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==root.origin||!u.pathname.startsWith(root.pathname))return;
 if(u.pathname.startsWith(new URL('pocket/',root).pathname)){event.respondWith((async()=>{const c=await caches.open('journy-pocket-assets-v1');return u.searchParams.has('install')||u.pathname===new URL('pocket/pack.json',root).pathname?fetch(req):await c.match(u.origin+u.pathname)||fetch(req)})());return}
 if(u.pathname.startsWith(new URL('piper/',root).pathname)){event.respondWith((async()=>{const c=await caches.open('journy-piper-assets-v1');return u.searchParams.has('install')?fetch(req):await c.match(u.origin+u.pathname)||fetch(req)})());return}
 if(u.pathname.startsWith(new URL('natural-voice/',root).pathname)||u.pathname===new URL('release.json',root).pathname)return;
 if(req.mode==='navigate'){
  event.respondWith((async()=>{
   const cache=await caches.open(CACHE);
   const cached=await cache.match(u.origin+u.pathname)||await cache.match(shell);
   if(!cached)return fetch(req);
   return new Response(await cached.arrayBuffer(),{status:cached.status,statusText:cached.statusText,headers:cached.headers});
  })());return;
 }
 const canonical=u.origin+u.pathname;
 if(!urls.has(canonical))return;
 event.respondWith((async()=>{const cache=await caches.open(CACHE);return (await cache.match(canonical))||fetch(req);})());
});
