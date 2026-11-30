const KEY='journy-natural-voice-choice-v1';
type Choice='F1'|'M1'|'system';type Reply={ok:boolean;installed?:boolean;audio?:ArrayBuffer;error?:string;progress?:{done:number;total:number}};
let frame:HTMLIFrameElement|undefined,loading:Promise<HTMLIFrameElement>|undefined;
let generation=0,audio:HTMLAudioElement|undefined,url:string|undefined,abort:AbortController|undefined;
export function naturalChoice():Choice{try{const v=localStorage.getItem(KEY);return v==='F1'||v==='M1'?v:'system'}catch{return 'system'}}
export function setNaturalChoice(v:Choice){try{localStorage.setItem(KEY,v)}catch{}stopNatural()}
function bounded<T>(p:Promise<T>,ms:number):Promise<T>{let timer=0;return Promise.race([p,new Promise<T>((_,reject)=>{timer=window.setTimeout(()=>reject(Error('Délai vocal dépassé')),ms)})]).finally(()=>clearTimeout(timer))}
async function connect(){if(frame?.isConnected&&!loading)return frame;if(loading)return loading;const el=document.createElement('iframe');el.hidden=true;el.title='Moteur vocal naturel';el.src=new URL('natural-voice/index.html',document.baseURI).href;frame=el;loading=bounded(new Promise<HTMLIFrameElement>((resolve,reject)=>{el.addEventListener('load',()=>resolve(el),{once:true});el.addEventListener('error',()=>reject(Error('Moteur indisponible')),{once:true});document.body.append(el)}),10000);try{return await loading}catch(e){el.remove();frame=undefined;throw e}finally{loading=undefined}}
async function request(action:string,payload:object={},ms=10000,progress?:(p:{done:number;total:number})=>void,signal?:AbortSignal){const el=await connect();if(signal?.aborted)throw Error('Annulé');const ch=new MessageChannel();let onAbort:()=>void=()=>{};try{return await bounded(new Promise<Reply>((resolve,reject)=>{onAbort=()=>reject(Error('Annulé'));signal?.addEventListener('abort',onAbort,{once:true});ch.port1.onmessage=e=>{const r:Reply=e.data;if(r.progress){progress?.(r.progress);return}r.ok?resolve(r):reject(Error(r.error||'Moteur indisponible'))};el.contentWindow?.postMessage({protocol:'journy-natural-v1',action,...payload},location.origin,[ch.port2])}),ms)}finally{signal?.removeEventListener('abort',onAbort);ch.port1.close()}}
export function installNatural(accepted:boolean,progress:(p:{done:number;total:number})=>void){return request('install',{accepted},900000,progress)}
export function naturalStatus(){return request('status')}
export async function removeNatural(){setNaturalChoice('system');return request('remove',{},15000)}
function clear(){if(audio){audio.onended=null;audio.onerror=null;audio.pause();audio.removeAttribute('src');audio.load();audio=undefined}if(url){URL.revokeObjectURL(url);url=undefined}}
export function stopNatural(){generation++;abort?.abort();abort=undefined;clear();frame?.contentWindow?.postMessage({protocol:'journy-natural-v1',action:'cancel'},location.origin)}
export function speakNatural(text:string,volume:number,rate:number,onEnd:()=>void,onFailure:()=>void){
 const choice=naturalChoice();if(choice==='system'||text.length>2900)return false;const token=generation;let finished=false,started=false;
 const finish=(fail:boolean)=>{if(token!==generation||finished)return;finished=true;clear();abort=undefined;if(fail&&!started)onFailure();else onEnd()};
 abort=new AbortController();void(async()=>{try{const r=await request('synthesize',{text,voice:choice},28000,undefined,abort?.signal);if(token!==generation)return;if(!(r.audio instanceof ArrayBuffer)||r.audio.byteLength<44)throw Error('Audio vide');url=URL.createObjectURL(new Blob([r.audio],{type:'audio/wav'}));audio=new Audio(url);audio.volume=Math.max(0,Math.min(1,volume));audio.playbackRate=rate;audio.onended=()=>finish(false);audio.onerror=()=>finish(true);await audio.play();started=true}catch{finish(true)}})();return true
}
