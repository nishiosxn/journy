let worker,seq=0,audio;
const result=document.querySelector('#result');
async function native(text){if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)throw Error('Synthèse système indisponible');const u=new SpeechSynthesisUtterance(text);u.lang='fr-FR';u.rate=.9;window.speechSynthesis.speak(u);return {engine:'system'};}
function bounded(p,ms,label){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+' timeout '+ms+' ms')),ms)})]).finally(()=>clearTimeout(timer))}
async function prepare(){const start=performance.now();try{await navigator.serviceWorker.register('/sw.js');await bounded(navigator.serviceWorker.ready,90000,'voice cache');if(!navigator.serviceWorker.controller)await bounded(new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true})),5000,'controller');const cache=await caches.open('journy-piper-experiment-v3');const keys=await cache.keys();return {ok:keys.some(r=>r.url.endsWith('.onnx')),ms:Math.round(performance.now()-start),stored:keys.map(r=>new URL(r.url).pathname)}}catch(e){return {ok:false,reason:String(e),ms:Math.round(performance.now()-start)}}}
async function synth(text,ms){
 worker??=new Worker('/voice-worker.js');const w=worker,id=++seq;
 let timer;
 return new Promise((resolve,reject)=>{
  const finish=()=>{clearTimeout(timer);w.removeEventListener('message',onmessage);w.removeEventListener('error',onerror)};
  const fail=e=>{finish();w.terminate();if(worker===w)worker=null;reject(e)};
  const onmessage=e=>{if(e.data.id!==id)return;if(!e.data.ok){fail(Error(e.data.error));return}finish();resolve(e.data)};
  const onerror=e=>fail(Error(e.message||'Worker failure'));
  w.addEventListener('message',onmessage);w.addEventListener('error',onerror);timer=setTimeout(()=>fail(Error('Worker deadline')),ms);w.postMessage({id,text});
 });
}
async function speak(text,{forceFallback=false,cold=false}={}){
 const start=performance.now();try{if(forceFallback)throw Error('Défaillance forcée');
 const x=await synth(text,cold?45000:15000),blob=new Blob([x.audio],{type:'audio/wav'});
 if(audio){audio.pause();URL.revokeObjectURL(audio.src)}audio=new Audio(URL.createObjectURL(blob));
 return {engine:'piper',bytes:blob.size,seconds:x.seconds,ms:Math.round(performance.now()-start),workerMs:x.ms};
 }catch(e){return {...await native(text),reason:String(e),ms:Math.round(performance.now()-start)}}
}
window.piperExperiment={prepare,speak};
document.querySelector('#speak').onclick=async()=>{result.textContent=JSON.stringify(await speak('Bonjour. Votre rendez-vous est à midi et demi.',{cold:true}));if(audio)await audio.play().catch(()=>{});};
document.querySelector('#fallback').onclick=async()=>{result.textContent=JSON.stringify(await speak('Bonjour.',{forceFallback:true}));};
