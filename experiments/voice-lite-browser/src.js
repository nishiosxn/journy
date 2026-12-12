import {TtsSession} from '@mintplex-labs/piper-tts-web';
const $=s=>document.querySelector(s),t=()=>performance.now(),voiceId='fr_FR-siwis-medium';
const phrases=["Bonjour. Vous avez rendez-vous chez le kinésithérapeute à quinze heures.","Il est bientôt midi et demi. Votre rendez-vous commence dans quinze minutes.","Aujourd'hui, vous avez deux rendez-vous. À neuf heures, la promenade. À quatorze heures trente, les courses. Demain, c'est un anniversaire."];
let session,objectUrl;
window.voiceProof={runs:[]};
async function prepare(){
 const start=t();
 session=await TtsSession.create({voiceId,wasmPaths:{onnxWasm:location.origin+'/runtime/',piperData:location.origin+'/runtime/piper_phonemize.data',piperWasm:location.origin+'/runtime/piper_phonemize.wasm'}});
 window.voiceProof.loadMs=t()-start;$('#speak').disabled=false;$('#status').textContent='Prêt';
}
async function generate(i){
 const start=t(),blob=await session.predict(phrases[i]);const ms=t()-start;
 const buf=await blob.arrayBuffer();const v=new DataView(buf);
 if(buf.byteLength<10000||v.getUint32(0,false)!==0x52494646||v.getUint32(8,false)!==0x57415645)throw Error('WAV invalide');
 const wav=new AudioContext(),decoded=await wav.decodeAudioData(buf.slice(0));const duration=decoded.duration;let peak=0;for(const x of decoded.getChannelData(0))peak=Math.max(peak,Math.abs(x));await wav.close();if(duration<1||peak<0.003)throw Error('Audio vide');
 window.voiceProof.runs.push({phrase:i+1,ms,duration,rtf:ms/1000/duration,bytes:blob.size,peak});
 return blob;
}
window.runVoiceBenchmark=async()=>{if(!session)await prepare();for(let n=0;n<3;n++)for(let i=0;i<phrases.length;i++)await generate(i);return window.voiceProof};
$('#prepare').onclick=()=>prepare().catch(e=>{$('#status').textContent='Erreur : '+e.message;window.voiceProof.error=String(e)});
$('#speak').onclick=async()=>{try{const a=$('#audio');a.pause();if(objectUrl)URL.revokeObjectURL(objectUrl);const start=t();const blob=await generate(0);objectUrl=URL.createObjectURL(blob);a.src=objectUrl;const playing=new Promise((ok,fail)=>{a.addEventListener('playing',()=>ok(t()-start),{once:true});a.addEventListener('error',()=>fail(Error('Audio indisponible')),{once:true})});await a.play();window.voiceProof.playStartMs=await playing;$('#status').textContent='Lecture en cours'}catch(e){window.voiceProof.error=String(e);$('#status').textContent='Erreur : '+e.message}};
