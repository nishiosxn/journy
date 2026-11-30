import * as tts from '@diffusionstudio/vits-web';
const voiceId='fr_FR-siwis-medium';
let audio=null;
const result=document.querySelector('#result');
function bounded(p,ms,label){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+' timeout '+ms+' ms')),ms)})]).finally(()=>clearTimeout(timer))}
async function native(text){if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)throw Error('Synthèse système indisponible');const u=new SpeechSynthesisUtterance(text);u.lang='fr-FR';u.rate=.9;window.speechSynthesis.speak(u);return {engine:'system'};}
let lastProgress=0;
const progress=p=>{const percent=p.total?Math.floor(p.loaded/p.total*100):0;if(Date.now()-lastProgress>2000||percent===100){lastProgress=Date.now();console.log('PIPER_DOWNLOAD',JSON.stringify({url:p.url,loaded:p.loaded,total:p.total}));}};
async function prepare(){const start=performance.now();try{console.log('PIPER_PREPARE_START');await bounded(tts.download(voiceId,progress),60000,'download');const stored=await bounded(tts.stored(),5000,'stored');console.log('PIPER_STORED',JSON.stringify(stored));return {ok:stored.includes(voiceId),ms:Math.round(performance.now()-start),stored};}catch(e){return {ok:false,ms:Math.round(performance.now()-start),reason:String(e)}}}
async function speak(text,{forceFallback=false,cold=false}={}){
 const start=performance.now();
 try {
  if(forceFallback)throw Error('Défaillance forcée pour tester le secours');
  console.log('PIPER_SYNTH_START');
  const wav=await bounded(tts.predict({text,voiceId},progress),cold?45000:15000,'synthesis');
  if(!(wav instanceof Blob)||wav.size<44)throw Error('Audio vide');
  const bytes=new Uint8Array(await wav.arrayBuffer());if(String.fromCharCode(...bytes.slice(0,4))!=='RIFF')throw Error('Format audio inattendu');
  const url=URL.createObjectURL(wav);if(audio){audio.pause();URL.revokeObjectURL(audio.src)}audio=new Audio(url);
  return {engine:'piper',bytes:wav.size,ms:Math.round(performance.now()-start),wav: Array.from(bytes.slice(0,12))};
 }catch(e){console.error('PIPER_FALLBACK',String(e));return {...await native(text),reason:String(e),ms:Math.round(performance.now()-start)}}
}
window.piperExperiment={speak,prepare};
document.querySelector('#speak').onclick=async()=>{result.textContent=JSON.stringify(await speak('Bonjour. Votre rendez-vous est à midi et demi.',{cold:true}));if(audio)await audio.play().catch(()=>{});};
document.querySelector('#fallback').onclick=async()=>{result.textContent=JSON.stringify(await speak('Bonjour.',{forceFallback:true}));};
