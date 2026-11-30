const SHELL='journy-supertonic-test-shell-v1',PACK='journy-supertonic-test-pack-v1';
const root=new URL(self.registration.scope);
const shell=['index.html','app.js','style.css','pack.json','MODEL-LICENSE.txt','LICENSE-SUPERTONE-CODE.txt'].map(p=>new URL(p,root).href);
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(SHELL);await c.addAll(shell);await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==root.origin||!u.pathname.startsWith(root.pathname))return;
 const key=u.origin+u.pathname;
 if(shell.includes(key)||key===root.href){e.respondWith((async()=>{const c=await caches.open(SHELL);return await c.match(key===root.href?new URL('index.html',root).href:key)||fetch(e.request)})());return}
 if(u.pathname.startsWith(new URL('voice/',root).pathname)||key===new URL('voice-worker.js',root).href){e.respondWith((async()=>{const c=await caches.open(PACK);return await c.match(key,{ignoreVary:true})||fetch(e.request)})())}
});
