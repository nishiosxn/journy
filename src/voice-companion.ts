/* Generic local speech companion client. No GPL engine code is linked into Journy. */
import type {Preferences} from './types';
import {utterance} from './voice';
const KEY='journy-voice-companion-enabled-v1';
const origin=location.origin;
const url=new URL('voice-companion/index.html',document.baseURI);
let frame:HTMLIFrameElement|undefined,loading:Promise<HTMLIFrameElement>|undefined;
let generation=0, audio:HTMLAudioElement|undefined, blobURL:string|undefined, abortPending:(()=>void)|undefined;
export function companionEnabled(){try{return localStorage.getItem(KEY)==='on'}catch{return false}}
export function setCompanionEnabled(on:boolean){try{localStorage.setItem(KEY,on?'on':'off')}catch{}if(!on)stopSpeech()}
function bounded<T>(p:Promise<T>,ms:number):Promise<T>{let timer:number;return Promise.race([p,new Promise<T>((_,reject)=>{timer=window.setTimeout(()=>reject(Error('Délai vocal dépassé')),ms)})]).finally(()=>clearTimeout(timer))}
async function connection(){
 if(frame?.isConnected&&!loading)return frame;
 if(loading)return loading;
 const el=document.createElement('iframe');el.hidden=true;el.title='Compagnon vocal local';el.src=url.href;
 frame=el;loading=bounded(new Promise<HTMLIFrameElement>((resolve,reject)=>{el.addEventListener('load',()=>resolve(el),{once:true});el.addEventListener('error',()=>reject(Error('Compagnon indisponible')),{once:true});document.body.append(el)}),10000);
 try{return await loading}catch(e){el.remove();frame=undefined;throw e}finally{loading=undefined}
}
type Reply={ok:boolean;error?:string;installed?:boolean;bytes?:number;audio?:ArrayBuffer};
async function request(action:string,payload:object={},ms=10000,signal?:AbortSignal):Promise<Reply>{
 const el=await connection();if(signal?.aborted)throw Error('Annulé');
 const channel=new MessageChannel();
 try{return await bounded(new Promise<Reply>((resolve,reject)=>{
  channel.port1.onmessage=e=>{const r=e.data;if(r?.ok)resolve(r);else reject(Error(r?.error||'Compagnon indisponible'))};
  signal?.addEventListener('abort',()=>reject(Error('Annulé')),{once:true});
  if(!el.contentWindow)reject(Error('Compagnon indisponible'));
  else el.contentWindow.postMessage({protocol:'local-tts-v1',action,...payload},origin,[channel.port2])
 }),ms)}finally{channel.port1.close()}
}
export async function companionStatus(){return request('status')}
export async function installCompanion(){return request('install',{},180000)}
export async function removeCompanion(){setCompanionEnabled(false);return request('remove',{},15000)}
function clearAudio(){if(audio){audio.onended=null;audio.onerror=null;audio.pause();audio.removeAttribute('src');audio.load();audio=undefined}if(blobURL){URL.revokeObjectURL(blobURL);blobURL=undefined}}
export function stopSpeech(){
 generation++;abortPending?.();abortPending=undefined;clearAudio();
 try{window.speechSynthesis?.cancel()}catch{}
 if(frame?.contentWindow)frame.contentWindow.postMessage({protocol:'local-tts-v1',action:'cancel'},origin);
}
export function speakLocal(text:string,p:Preferences,onEnd:()=>void=()=>{},onError:()=>void=()=>{}){
 stopSpeech();const token=generation;let finished=false,fallbackStarted=false;
 const finish=(failed=false)=>{if(token!==generation||finished)return;finished=true;clearAudio();abortPending=undefined;(failed?onError:onEnd)()};
 const fallback=()=>{if(token!==generation||finished||fallbackStarted)return;fallbackStarted=true;clearAudio();try{
  if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)throw Error('Voix système indisponible');
  const u=utterance(text,p);u.onend=()=>finish();u.onerror=()=>finish(true);window.speechSynthesis.speak(u)
 }catch{finish(true)}};
 if(!companionEnabled()){fallback();return}
 const abort=new AbortController();abortPending=()=>abort.abort();
 void (async()=>{try{
  const result=await request('synthesize',{text:text.slice(0,12000)},12000,abort.signal);
  if(token!==generation)return;
  if(!(result.audio instanceof ArrayBuffer)||result.audio.byteLength<44)throw Error('Audio vide');
  blobURL=URL.createObjectURL(new Blob([result.audio],{type:'audio/wav'}));
  audio=new Audio(blobURL);audio.volume=Math.max(0,Math.min(1,p.volume/100));audio.playbackRate=p.voiceRate??.9;
  audio.onended=()=>finish();audio.onerror=()=>fallback();await audio.play();
 }catch{fallback()}})()
}
