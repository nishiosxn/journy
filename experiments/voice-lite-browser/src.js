import {TtsSession} from '@mintplex-labs/piper-tts-web';
const $=s=>document.querySelector(s),t=()=>performance.now(),voiceId='fr_FR-siwis-medium';
const phrases=["Bonjour. Vous avez rendez-vous chez le kinésithérapeute à quinze heures.","Il est bientôt midi et demi. Votre rendez-vous commence dans quinze minutes.","Aujourd'hui, vous avez deux rendez-vous. À neuf heures, la promenade. À quatorze heures trente, les courses. Demain, c'est un anniversaire."];
let session,context,source,cache=new Map();
function audioContext(){return context??=new AudioContext()}
async function unlock(){const c=audioContext();if(c.state!=='running')await c.resume();return c}
window.voiceProof={runs:[]};
async function prepare(){
 const start=t();
 await unlock();
 session=await TtsSession.create({voiceId,wasmPaths:{onnxWasm:location.origin+'/runtime/',piperData:location.origin+'/runtime/piper_phonemize.data',piperWasm:location.origin+'/runtime/piper_phonemize.wasm'}});
 window.voiceProof.loadMs=t()-start;$('#speak').disabled=false;$('#status').textContent='Prêt';
}
async function generate(i){
 const start=t(),blob=await session.predict(phrases[i]);const ms=t()-start;
 const buf=await blob.arrayBuffer();const v=new DataView(buf);
 if(buf.byteLength<10000||v.getUint32(0,false)!==0x52494646||v.getUint32(8,false)!==0x57415645)throw Error('WAV invalide');
 const decoded=await audioContext().decodeAudioData(buf.slice(0));const duration=decoded.duration;let peak=0;for(const x of decoded.getChannelData(0))peak=Math.max(peak,Math.abs(x));if(duration<1||peak<0.003)throw Error('Audio vide');
 window.voiceProof.runs.push({phrase:i+1,ms,duration,rtf:ms/1000/duration,bytes:blob.size,peak});
 cache.set(i,decoded);$('#speak-cached').disabled=false;return decoded;
}
window.runVoiceBenchmark=async()=>{if(!session)await prepare();for(let n=0;n<3;n++)for(let i=0;i<phrases.length;i++)await generate(i);return window.voiceProof};
$('#prepare').onclick=()=>prepare().catch(e=>{$('#status').textContent='Erreur : '+e.message;window.voiceProof.error=String(e)});
async function play(cached){
 const start=t(),c=await unlock();
 if(source){try{source.stop()}catch{}source.disconnect()}
 const buffer=cached?cache.get(0):await generate(0);
 if(!buffer)throw Error('Annonce non préparée');
 source=c.createBufferSource();source.buffer=buffer;
 const analyser=c.createAnalyser();analyser.fftSize=1024;source.connect(analyser);analyser.connect(c.destination);
 const data=new Float32Array(analyser.fftSize);
 source.start();
 // The analyser observes the real Web Audio graph (not a synthetic timing result).
 const audible=await new Promise((ok,fail)=>{const began=t(),check=()=>{analyser.getFloatTimeDomainData(data);if(data.some(x=>Math.abs(x)>.002))return ok(t()-start);if(t()-began>4000)return fail(Error('Aucun signal audio détecté'));requestAnimationFrame(check)};check()});
 window.voiceProof[cached?'cachedPlayStartMs':'playStartMs']=audible;$('#status').textContent='Lecture en cours';
}
const handle=cached=>()=>{play(cached).catch(e=>{window.voiceProof.error=String(e);$('#status').textContent='Erreur : '+e.message})};
$('#speak').onclick=handle(false);
$('#speak-cached').onclick=handle(true);
