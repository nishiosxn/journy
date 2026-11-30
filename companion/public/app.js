/* SPDX-License-Identifier: GPL-3.0-or-later
 * Standalone TTS app. Generic local-tts-v1 request/response protocol.
 * No access to host storage, no logging or retention of speech text. */
const root=new URL('./',location.href),KEY='journy-voice-companion-pack-v1';
let worker,seq=0,pending=null,installing=null,audio=null,audioURL=null;
const status=document.getElementById('status');
const absolute=p=>new URL(p,root).href;
const getManifest=async()=>{const r=await fetch(absolute('pack.json'));if(!r.ok)throw Error('Manifest unavailable');return r.json()};
function bounded(p,ms){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Deadline exceeded')),ms)})]).finally(()=>clearTimeout(timer))}
async function setup(){await navigator.serviceWorker.register(absolute('sw.js'),{scope:root.href});await bounded(navigator.serviceWorker.ready,10000);
 if(!navigator.serviceWorker.controller||!navigator.serviceWorker.controller.scriptURL.endsWith('/voice-companion/sw.js')){
  await bounded(new Promise(resolve=>{const check=()=>{if(navigator.serviceWorker.controller?.scriptURL.endsWith('/voice-companion/sw.js')){navigator.serviceWorker.removeEventListener('controllerchange',check);resolve()}};navigator.serviceWorker.addEventListener('controllerchange',check);check()}),10000)
 }}
let prepared;function ready(){return prepared??=(setup().catch(e=>{prepared=undefined;throw e}))}
async function installed(){await ready();const m=await getManifest(),c=await caches.open(KEY);const marker=await c.match(absolute('pack-installed'));if(!marker||await marker.text()!==m.version)return false;for(const f of m.files){if(!await c.match(absolute(f.path)))return false}return true}
async function digest(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join('')}
const upstreamBase='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.18.0/dist/';
const upstreamNames=new Set(['ort.min.js','ort-wasm.wasm','ort-wasm-simd.wasm','ort-wasm-threaded.wasm','ort-wasm-simd-threaded.wasm']);
function assetSource(f){
 if(!f.url)return absolute(f.path);
 const name=f.path.split('/').pop();
 if(!upstreamNames.has(name)||f.path!=='voice/'+name||f.url!==upstreamBase+name)throw Error('Source de téléchargement non autorisée');
 return f.url;
}
async function install(){
 if(installing)return installing;
 installing=(async()=>{await ready();if(await installed())return {installed:true};const m=await getManifest();const c=await caches.open(KEY);await c.delete(absolute('pack-installed'));
 try{for(const f of m.files){const res=await fetch(assetSource(f),{cache:'no-store',credentials:f.url?'omit':'same-origin',referrerPolicy:'no-referrer',redirect:f.url?'error':'follow',mode:f.url?'cors':'same-origin'});if(!res.ok)throw Error('Ressource indisponible : '+f.path);const data=await res.arrayBuffer();if(data.byteLength!==f.bytes||await digest(data)!==f.sha256)throw Error('Intégrité incorrecte : '+f.path);await c.put(absolute(f.path),new Response(data,{headers:{'Content-Type':f.path.endsWith('.js')?'application/javascript':f.path.endsWith('.wasm')?'application/wasm':res.headers.get('Content-Type')||'application/octet-stream'}}))}
 await c.put(absolute('pack-installed'),new Response(m.version));return {installed:true,bytes:m.files.reduce((n,f)=>n+f.bytes,0)}
 }catch(e){await caches.delete(KEY);throw e}})();
 try{return await installing}finally{installing=null}
}
function cancel(){if(pending){pending.reject(Error('Annulé'));clearTimeout(pending.timer);pending=null}if(worker){worker.terminate();worker=null}if(audio){audio.pause();audio=null}if(audioURL){URL.revokeObjectURL(audioURL);audioURL=null}}
async function remove(){if(installing)throw Error('Installation en cours');cancel();await caches.delete(KEY);return {installed:false}}
async function synthesize(text){
 if(typeof text!=='string'||!text.trim()||text.length>12000)throw Error('Texte invalide');
 if(pending)throw Error('Lecture déjà en cours');
 if(!await installed())throw Error('Voix non installée');
 if(pending)throw Error('Lecture déjà en cours');
 worker??=new Worker(absolute('voice-worker.js'));const w=worker,id=++seq;
 return new Promise((resolve,reject)=>{
  const finish=()=>{if(pending?.id===id){clearTimeout(pending.timer);pending=null}w.onmessage=null;w.onerror=null};
  const fail=e=>{finish();w.terminate();if(worker===w)worker=null;reject(e)};
  const timer=setTimeout(()=>fail(Error('Délai de synthèse dépassé')),11000);pending={id,reject,timer};
  w.onmessage=e=>{if(e.data.id!==id)return;if(!e.data.ok){fail(Error(e.data.error));return}finish();resolve({audio:e.data.audio,ms:e.data.ms,seconds:e.data.seconds})};
  w.onerror=e=>fail(Error(e.message||'Moteur indisponible'));w.postMessage({id,text});
 })
}
async function dispatch(action,text){switch(action){case 'status':return {installed:await installed()};case 'install':return install();case 'remove':return remove();case 'synthesize':return synthesize(text);case 'cancel':cancel();return {};default:throw Error('Commande inconnue')}}
window.addEventListener('message',async e=>{
 if(e.origin!==location.origin||e.source!==window.parent||e.data?.protocol!=='local-tts-v1')return;
 const port=e.ports[0];if(e.data.action==='cancel'){cancel();return}if(!port)return;
 try{const r=await dispatch(e.data.action,e.data.text);port.postMessage({ok:true,...r},r.audio?[r.audio]:[])}catch(err){port.postMessage({ok:false,error:String(err)})}finally{port.close()}
});
const show=async(action,fn)=>{try{status.textContent=action;await fn()}catch(e){status.textContent=String(e)}};
document.querySelector('#install').onclick=()=>show('Installation…',async()=>{await install();status.textContent='Voix prête hors ligne.'});
document.querySelector('#remove').onclick=()=>show('Suppression…',async()=>{await remove();status.textContent='Ressources vocales supprimées.'});
document.querySelector('#speak').onclick=()=>show('Synthèse…',async()=>{cancel();const r=await synthesize(document.querySelector('#phrase').value);audioURL=URL.createObjectURL(new Blob([r.audio],{type:'audio/wav'}));audio=new Audio(audioURL);await audio.play();status.textContent='Lecture en cours.';audio.onended=()=>{status.textContent='Lecture terminée.';cancel()}});
document.querySelector('#stop').onclick=()=>{cancel();status.textContent='Lecture arrêtée.'};
void installed().then(ok=>{status.textContent=ok?'Voix prête hors ligne.':'Voix non installée.'}).catch(()=>{status.textContent='Voix indisponible.'});
