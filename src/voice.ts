import type {Preferences} from './types';
import {pocketChoice,playPocket,stopPocket,resetPocketScope,cancelPocketPreview} from './pocket-voice';
const numbers=['zéro','une','deux','trois','quatre','cinq','six','sept','huit','neuf','dix','onze','douze','treize','quatorze','quinze','seize','dix-sept','dix-huit','dix-neuf'];
function number(n:number){if(n<20)return numbers[n];const tens=['','','vingt','trente','quarante','cinquante'];return tens[Math.floor(n/10)]+(n%10===1?' et un':n%10?'-'+numbers[n%10]:'')}
export function spokenTime(value:string){if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))return value;const [h,m]=value.split(':').map(Number);const head=h===0?'minuit':h===12?'midi':(h===21?'vingt et une':number(h))+(h===1?' heure':' heures');return head+(m===0?'':m===30?(h===0||h===12?' et demi':' et demie'):' '+(m===1?'une':number(m)))}
function allVoices(){try{return window.speechSynthesis?.getVoices?.()||[]}catch{return []}}
export function localFrenchVoices(){return allVoices().filter(v=>v.localService&&/^fr(?:[-_]|$)/i.test(v.lang))}
export function hasSystemSpeech(){return !!(window.speechSynthesis&&window.SpeechSynthesisUtterance)}
export function warmSystemSpeech(){void allVoices()}
function rankFrenchVoices(voices:SpeechSynthesisVoice[]){
 const score=(v:SpeechSynthesisVoice)=>(/^fr[-_]fr$/i.test(v.lang)?20:0)+(/natural|enhanced|premium|neural|améliorée|haute qualité/i.test(v.name)?100:0)+(v.default?2:0);
 return [...voices].sort((a,b)=>score(b)-score(a))
}
export const DEVICE_DEFAULT_VOICE='@device-default';
export function selectedFrenchVoice(p:Preferences,voices=localFrenchVoices()){const ranked=rankFrenchVoices(voices);if(!p.voiceURI||p.voiceURI===DEVICE_DEFAULT_VOICE)return ranked.find(v=>v.default)||ranked.find(v=>/google/i.test(v.name+' '+v.voiceURI))||ranked[0];return voices.find(v=>v.voiceURI===p.voiceURI)||ranked[0]}
export function systemVoiceName(p:Preferences,voices=localFrenchVoices()){return selectedFrenchVoice(p,voices)?.name||'Voix par défaut du navigateur (non identifiée)'}
export function utterance(text:string,p:Preferences,selected=selectedFrenchVoice(p)){const u=new SpeechSynthesisUtterance(text);u.pitch=1; if(selected){u.voice=selected;u.lang=selected.lang}else u.lang='fr-FR';u.rate=p.voiceRate??.9;u.volume=p.volume/100;return u}

let generation=0,privateVoice=false,stopWaiting:undefined|(()=>void);
export function setPrivateVoice(active:boolean){stopVoice();resetPocketScope();privateVoice=active;}
export function stopVoice(){generation++;stopWaiting?.();stopWaiting=undefined;stopPocket();cancelPocketPreview();try{window.speechSynthesis?.cancel()}catch{}}
export function speakVoice(text:string,p:Preferences,onEnd:()=>void=()=>{},onError:(reason:string)=>void=()=>{},onFallback:(name:string)=>void=()=>{}){
 stopVoice();const token=generation;
 const native=()=>{if(token!==generation)return; speakNative(text,p,onEnd,onError,onFallback,token)};
 if(pocketChoice()){const fallback=()=>{if(token!==generation)return;onFallback('voix de secours : '+systemVoiceName(p));native()};if(!playPocket(text,p.volume/100,p.voiceRate??.9,()=>{if(token===generation)onEnd()},fallback))fallback();return}
 native()
}
// Explicit independent preview: never route a system-voice audition through Estelle.
export function speakSystemVoice(text:string,p:Preferences,onEnd:()=>void,onError:(reason:string)=>void,onFallback:(name:string)=>void=()=>{}){stopVoice();speakNative(text,p,onEnd,onError,onFallback,generation,false,true)}
function speakNative(text:string,p:Preferences,onEnd:()=>void,onError:(reason:string)=>void,onFallback:(name:string)=>void,token:number,ready=false,publicSample=false){
 if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){onError('Synthèse vocale indisponible sur cet appareil.');return}
 const voices=rankFrenchVoices(localFrenchVoices()),chosen=selectedFrenchVoice(p,voices);
 if(!chosen&&!ready){
  const synth=window.speechSynthesis;
  let timer=0,settled=false;
  const cleanup=()=>{clearTimeout(timer);synth.removeEventListener?.('voiceschanged',changed);if(stopWaiting===cleanup)stopWaiting=undefined};
  const retry=()=>{if(settled)return;settled=true;cleanup();if(token===generation)speakNative(text,p,onEnd,onError,onFallback,token,true,publicSample)};
  const changed=()=>{if(localFrenchVoices().length)retry()};
  stopWaiting=cleanup;synth.addEventListener?.('voiceschanged',changed);timer=window.setTimeout(retry,1200);changed();return
 }
 // Do not send private family text to an unidentified synthesis service.
 if(!chosen&&privateVoice&&!publicSample){onError('Activez une voix française hors connexion dans les réglages de la tablette, puis réessayez.');return}
 if(!chosen&&allVoices().length&&!publicSample){onError('Aucune voix française locale disponible.');return}
 const candidates:(SpeechSynthesisVoice|undefined)[]=chosen?[chosen,...voices.filter(v=>v.voiceURI!==chosen.voiceURI)]:[undefined];
 let i=0,finished=false;
 function attempt(){
  if(token!==generation||finished)return;
  const v=candidates[i];let started=false,settled=false;
  const finishError=(reason:string)=>{
   if(settled||finished||token!==generation)return;settled=true;
   // Retry only before any speech starts, and never retry cancellation or denied playback.
   if(!started&&i+1<candidates.length&&/voice-unavailable|language-unavailable|synthesis-unavailable|synthesis-failed|audio-busy|network|unknown/i.test(reason)){
    i++;onFallback(candidates[i]?.name||'voix française');attempt();return
   }
   finished=true;onError('Lecture vocale indisponible. Vérifiez la voix dans les paramètres de l’appareil.')
  };
  try{const u=utterance(text,p,v);u.onstart=()=>{started=true};u.onend=()=>{if(settled||finished||token!==generation)return;settled=true;finished=true;onEnd()};u.onerror=e=>finishError(e.error||'unknown');window.speechSynthesis.speak(u)}
  catch{finishError('synthesis-failed')}
 }
 attempt()
}
