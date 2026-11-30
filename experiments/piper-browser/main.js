import * as tts from '@diffusionstudio/vits-web';
const voiceId='fr_FR-siwis-medium';
let audio=null;
const result=document.querySelector('#result');
async function native(text){if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)throw Error('Synthèse système indisponible');const u=new SpeechSynthesisUtterance(text);u.lang='fr-FR';u.rate=.9;window.speechSynthesis.speak(u);return {engine:'system'};}
async function speak(text,{forceFallback=false}={}){
 const start=performance.now();
 try {
  if(forceFallback)throw Error('Défaillance forcée pour tester le secours');
  const wav=await tts.predict({text,voiceId});
  if(!(wav instanceof Blob)||wav.size<44)throw Error('Audio vide');
  const bytes=new Uint8Array(await wav.arrayBuffer());if(String.fromCharCode(...bytes.slice(0,4))!=='RIFF')throw Error('Format audio inattendu');
  const url=URL.createObjectURL(wav);if(audio){audio.pause();URL.revokeObjectURL(audio.src)}audio=new Audio(url);
  const elapsed=performance.now()-start;
  return {engine:'piper',bytes:wav.size,ms:Math.round(elapsed),wav: Array.from(bytes.slice(0,12))};
 }catch(e){return {...await native(text),reason:String(e),ms:Math.round(performance.now()-start)}}
}
window.piperExperiment={speak};
document.querySelector('#speak').onclick=async()=>{result.textContent=JSON.stringify(await speak('Bonjour. Votre rendez-vous est à midi et demi.'));if(audio)await audio.play().catch(()=>{});};
document.querySelector('#fallback').onclick=async()=>{result.textContent=JSON.stringify(await speak('Bonjour.',{forceFallback:true}));};
