// Journy natural voice — independent local engine. No family storage access.
const PACK='journy-natural-voice-pack-v1',root=new URL('./',location.href),abs=p=>new URL(p,root).href;
let worker,pending,seq=0,installing,prepared,operation=0;
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
function bounded(p,ms){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Délai dépassé')),ms)})]).finally(()=>clearTimeout(timer))}
async function setup(){await navigator.serviceWorker.register(abs('sw.js'),{scope:root.href});await bounded(navigator.serviceWorker.ready,10000);if(!navigator.serviceWorker.controller?.scriptURL.endsWith('/natural-voice/sw.js'))await bounded(new Promise(resolve=>{const check=()=>{if(navigator.serviceWorker.controller?.scriptURL.endsWith('/natural-voice/sw.js')){navigator.serviceWorker.removeEventListener('controllerchange',check);resolve()}};navigator.serviceWorker.addEventListener('controllerchange',check);check()}),10000)}
const ready=()=>prepared??=(setup().catch(e=>{prepared=undefined;throw e}));
const manifest=async()=>{const r=await fetch(abs('pack.json'));if(!r.ok)throw Error('Manifeste indisponible');return r.json()};
async function installed(){await ready();const m=await manifest(),c=await caches.open(PACK),marker=await c.match(abs('installed'));if(!marker||await marker.text()!==m.version)return false;for(const f of m.files){if(!await c.match(abs(f.path)))return false}return true}
const modelBase='https://huggingface.co/supertone-oss-archive/supertonic-3/resolve/aafc6e32416a594460b32413efc49d7fe4ce6d46/',runtimeBase='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.18.0/dist/';
function source(f){const p=f.path.slice(6);if(!f.path.startsWith('voice/')||p.includes('..')||f.url!==(p.includes('/')?modelBase+p:runtimeBase+p))throw Error('Source non autorisée');return f.url}
async function install(accepted,progress){if(accepted!==true)throw Error('Acceptez les conditions du modèle');if(installing)return installing;
 installing=(async()=>{await ready();if(await installed())return {installed:true};const m=await manifest(),c=await caches.open(PACK);await c.delete(abs('installed'));let done=0;const total=m.files.reduce((s,x)=>s+x.bytes,0);
 try{for(const f of m.files){const key=abs(f.path);progress({done,total});const r=await fetch(source(f),{cache:'no-store',mode:'cors',credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)throw Error('Téléchargement impossible : '+f.path);const b=await r.arrayBuffer();if(b.byteLength!==f.bytes||await digest(b)!==f.sha256)throw Error('Intégrité incorrecte : '+f.path);await c.put(key,new Response(b,{headers:{'Content-Type':f.path.endsWith('.js')?'application/javascript':f.path.endsWith('.wasm')?'application/wasm':f.path.endsWith('.json')?'application/json':'application/octet-stream'}}));done+=f.bytes}
 await c.put(abs('installed'),new Response(m.version));progress({done,total});return {installed:true,bytes:total};
 }catch(e){await caches.delete(PACK);throw e}})();try{return await installing}finally{installing=null}}
function stop(){operation++;if(pending){clearTimeout(pending.timer);pending.reject(Error('Annulé'));pending=null;if(worker){worker.terminate();worker=null}}}
async function remove(){if(installing)throw Error('Installation en cours');stop();worker?.terminate();worker=null;await caches.delete(PACK);return {installed:false}}
async function synth(text,voice){
 const token=operation;if(typeof text!=='string'||!text.trim()||text.length>2900||!['F1','M1'].includes(voice))throw Error('Texte invalide');
 if(pending||!await installed()||token!==operation)throw Error('Voix indisponible');if(pending)throw Error('Synthèse en cours');
 worker??=new Worker(abs('voice-worker.js'));const id=++seq,w=worker;
 return new Promise((resolve,reject)=>{const finish=()=>{if(pending?.id===id){clearTimeout(pending.timer);pending=null}w.onmessage=null;w.onerror=null};const fail=e=>{finish();w.terminate();if(worker===w)worker=null;reject(e)};
 const deadline=Math.min(90000,Math.max(30000,20000+Math.ceil(text.length/100)*15000));
 const timer=setTimeout(()=>fail(Error('Délai de synthèse dépassé')),deadline);pending={id,timer,reject};w.onmessage=e=>{if(e.data.id!==id)return;e.data.ok?(finish(),resolve(e.data)):fail(Error(e.data.error))};w.onerror=e=>fail(Error(e.message));w.postMessage({id,text:'Voix de synthèse. '+text,voice})})
}
window.addEventListener('message',async e=>{if(e.origin!==location.origin||e.source!==window.parent||e.data?.protocol!=='journy-natural-v1')return;const p=e.ports[0],d=e.data;if(d.action==='cancel'){stop();return}if(!p)return;try{let r;
 switch(d.action){case 'install':r=await install(d.accepted,x=>p.postMessage({progress:x}));break;case 'status':r={installed:await installed()};break;case 'remove':r=await remove();break;case 'synthesize':r=await synth(d.text,d.voice);break;default:throw Error('Commande inconnue')}
 p.postMessage({ok:true,...r},r.audio?[r.audio]:[])}catch(error){p.postMessage({ok:false,error:String(error)})}finally{p.close()}});
