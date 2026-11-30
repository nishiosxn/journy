const PACK='journy-supertonic-test-pack-v1',root=new URL('./',location.href),abs=p=>new URL(p,root).href;
const status=document.querySelector('#status'),audio=document.querySelector('#audio');
let worker,pending,seq=0,installing,url;
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
async function ready(){await navigator.serviceWorker.register(abs('sw.js'));await navigator.serviceWorker.ready;if(!navigator.serviceWorker.controller)await new Promise(r=>navigator.serviceWorker.addEventListener('controllerchange',r,{once:true}))}
const manifest=async()=>{const r=await fetch(abs('pack.json'));if(!r.ok)throw Error('Manifest unavailable');return r.json()};
async function installed(){await ready();const m=await manifest(),c=await caches.open(PACK),marker=await c.match(abs('installed'));return !!marker&&await marker.text()===m.version}
async function install(){
 if(installing)return installing;
 installing=(async()=>{await ready();if(await installed())return;const m=await manifest(),c=await caches.open(PACK);let done=0;try{
 for(const f of m.files){status.textContent='Téléchargement '+Math.round(done/1e6)+' / '+Math.round(m.files.reduce((s,x)=>s+x.bytes,0)/1e6)+' Mo';const r=await fetch(abs(f.path),{cache:'no-store'});if(!r.ok)throw Error(f.path);const b=await r.arrayBuffer();if(b.byteLength!==f.bytes||await digest(b)!==f.sha256)throw Error('Intégrité: '+f.path);await c.put(abs(f.path),new Response(b,{headers:{'Content-Type':f.path.endsWith('.js')?'application/javascript':f.path.endsWith('.wasm')?'application/wasm':r.headers.get('Content-Type')||'application/octet-stream'}}));done+=f.bytes}
 await c.put(abs('installed'),new Response(m.version));
 }catch(e){await caches.delete(PACK);throw e}})();try{await installing;status.textContent='Voix prête hors ligne.'}finally{installing=null}
}
function stop(){if(worker){worker.terminate();worker=null}if(pending){clearTimeout(pending.timer);pending.reject(Error('Annulé'));pending=null}audio.pause();audio.removeAttribute('src');if(url){URL.revokeObjectURL(url);url=null}}
async function synth(text,voice){
 if(!await installed())throw Error('Installer la voix avant lecture');if(pending)throw Error('Synthèse en cours');
 worker??=new Worker(abs('voice-worker.js'));const id=++seq,w=worker;
 return new Promise((resolve,reject)=>{const finish=()=>{clearTimeout(pending?.timer);pending=null;w.onmessage=null;w.onerror=null};const timer=setTimeout(()=>{finish();w.terminate();worker=null;reject(Error('Délai dépassé'))},90000);pending={timer,reject};w.onmessage=e=>{if(e.data.id!==id)return;finish();e.data.ok?resolve(e.data):reject(Error(e.data.error))};w.onerror=e=>{finish();reject(Error(e.message))};w.postMessage({id,text,voice})})
}
window.testVoice={install,installed,synth,stop,remove:async()=>{if(installing)throw Error('Installation en cours');stop();await caches.delete(PACK);status.textContent='Voix supprimée.'}};
const run=fn=>async()=>{try{await fn()}catch(e){status.textContent=String(e)}};
document.querySelector('#install').onclick=run(install);
document.querySelector('#remove').onclick=run(window.testVoice.remove);
document.querySelector('#stop').onclick=()=>{stop();status.textContent='Lecture arrêtée.'};
document.querySelector('#speak').onclick=run(async()=>{status.textContent='Génération locale…';const r=await synth(document.querySelector('#phrase').value,document.querySelector('#voice').value);if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(new Blob([r.audio],{type:'audio/wav'}));audio.src=url;status.textContent='Audio prêt.';await audio.play()});
