// Experimental client-only voice. Private audio exists only in this page's memory.
const CHOICE='journy-pocket-choice-v1',PACK='journy-pocket-assets-v1',ROOT=()=>new URL('pocket/',document.baseURI);
type Manifest={version:string;files:{path:string;bytes:number;sha256:string}[]};
let epoch=0,scope=-1,worker:Worker|undefined,context:AudioContext|undefined,source:AudioBufferSourceNode|undefined,gain:GainNode|undefined;
let idleTimer:number|undefined;
let pending:{id:number;reject:(e:Error)=>void;timer:number}|undefined,seq=0,playing=0,busy=false,installed=false,installing=false;
let previewText:string|undefined;
let wanted:string[]=[],attempted=new Set<string>(),buffers=new Map<string,AudioBuffer>(),failedUntil=0,packCheck:Promise<boolean>|undefined;
const MAX=8,MAX_BYTES=8*1024*1024,MAX_TEXT=500,IDLE_MS=15000;
export const pocketChoice=()=>{try{return localStorage.getItem(CHOICE)==='pocket'}catch{return false}};
export function choosePocket(on:boolean){try{localStorage.setItem(CHOICE,on?'pocket':'system')}catch{}resetPocketScope();installed=false;packCheck=undefined}
function rootAsset(path:string){if(!/^[a-zA-Z0-9_./-]+$/.test(path)||path.split('/').includes('..')||path.startsWith('/'))throw Error('Ressource invalide');return new URL(path,ROOT()).href}
// Match ONNX Runtime's SIMD capability probe. Download only the runtime the browser can use.
export function pocketRuntime(){try{return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]))?'ort-wasm-simd.wasm':'ort-wasm.wasm'}catch{return 'ort-wasm.wasm'}}
async function manifest():Promise<Manifest>{const r=await fetch(rootAsset('pack.json'),{cache:'no-store'});if(!r.ok)throw Error('Pack expérimental indisponible');const m:Manifest=await r.json();if(m.version!=='pocket-estelle-v1'||!Array.isArray(m.files)||m.files.length>80||m.files.reduce((n:number,f:{bytes:number})=>n+f.bytes,0)>160e6||!m.files.every((f:{path:string;bytes:number;sha256:string})=>typeof f.path==='string'&&Number.isInteger(f.bytes)&&f.bytes>0&&/^[a-f0-9]{64}$/.test(f.sha256)))throw Error('Manifeste invalide');if(new Set(m.files.map(f=>f.path)).size!==m.files.length||!['worker.js','synthesis.js','manifest.json','tokenizer.json','text_embeddings.f16','voices/estelle.f16','flow_lm_main_int8.onnx','flow_lm_flow_int8.onnx','mimi_decoder_int8.onnx','runtime/tokenizer.mjs','runtime/ort.mjs'].every(p=>m.files.some(f=>f.path===p)))throw Error('Pack incomplet');const runtime=pocketRuntime(),files=m.files.filter(f=>!/^runtime\/ort-wasm(?:-simd)?\.wasm$/.test(f.path)||f.path==='runtime/'+runtime);if(!files.some(f=>f.path==='runtime/'+runtime))throw Error('Runtime absent');return {...m,files}}
export async function pocketStatus(){try{const c=await caches.open(PACK),marker=await c.match(rootAsset('installed'));if(!marker)return false;const m:Manifest=await marker.json();if(m.version!=='pocket-estelle-v1'||!Array.isArray(m.files)||m.files.length<8)return false;for(const f of m.files)if(!await c.match(rootAsset(f.path)))return false;return true}catch{return false}}
export async function installPocket(progress:(done:number,total:number)=>void){if(installing)throw Error('Installation en cours');installing=true;try{const m=await manifest();resetPocketScope();installed=false;packCheck=undefined;await caches.delete(PACK);const c=await caches.open(PACK);let done=0;const total=m.files.reduce((n,f)=>n+f.bytes,0);for(const f of m.files){const url=rootAsset(f.path),r=await fetch(url+'?install=1',{cache:'reload',credentials:'same-origin',redirect:'error'});if(!r.ok)throw Error('Téléchargement impossible');const b=await r.arrayBuffer(),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');if(b.byteLength!==f.bytes||hash!==f.sha256)throw Error('Intégrité incorrecte');await c.put(url,new Response(b,{headers:{'Content-Type':r.headers.get('Content-Type')||'application/octet-stream'}}));done+=f.bytes;progress(done,total)}await c.put(rootAsset('installed'),new Response(JSON.stringify(m)));installed=true;packCheck=Promise.resolve(true)}catch(e){await caches.delete(PACK);installed=false;packCheck=undefined;throw e}finally{installing=false}}
export async function removePocket(){if(installing)throw Error('Installation en cours');choosePocket(false);await caches.delete(PACK)}
function ctx(){if(context&&context.state!=='closed')return context;return context=new AudioContext()}
function resumePocketContext(){try{void ctx().resume().catch(()=>{})}catch{}}
export function armPocket(){if(pocketChoice())resumePocketContext()}
export function cancelPocketPreview(){if(previewText!==undefined){previewText=undefined;if(!pocketChoice())resetPocketScope()}}
export function stopPocket(){playing++;if(source){source.onended=null;try{source.stop()}catch{}source.disconnect();source=undefined}gain?.disconnect();gain=undefined}
function clearIdle(){if(idleTimer!==undefined){clearTimeout(idleTimer);idleTimer=undefined}}
function stopWorker(){clearIdle();if(pending){clearTimeout(pending.timer);pending.reject(Error('Annulé'));pending=undefined}worker?.terminate();worker=undefined}
export function resetPocketScope(){previewText=undefined;epoch++;scope=-1;wanted=[];attempted.clear();buffers.clear();failedUntil=0;busy=false;stopPocket();stopWorker()}
function synth(text:string):Promise<ArrayBuffer>{return new Promise((resolve,reject)=>{clearIdle();const w=worker??=new Worker(rootAsset('worker.js'),{type:'module'}),id=++seq;const finish=()=>{if(pending?.id===id){clearTimeout(pending.timer);pending=undefined}};const fail=(reason:string)=>{finish();w.terminate();if(worker===w)worker=undefined;reject(Error(reason))};pending={id,reject,timer:window.setTimeout(()=>fail('Délai de préparation dépassé'),90000)};w.onmessage=e=>{if(e.data.id!==id)return;if(e.data.ok&&e.data.audio instanceof ArrayBuffer){finish();resolve(e.data.audio)}else if(e.data.unsupported){finish();reject(Error('Texte non pris en charge'))}else fail('Moteur indisponible')};w.onerror=()=>fail('Moteur indisponible');w.postMessage({id,text})})}
function prune(){let bytes=0;for(const text of [...buffers.keys()])if(!wanted.includes(text))buffers.delete(text);for(const text of wanted){const b=buffers.get(text);if(!b)continue;const n=b.length*b.numberOfChannels*4;if(bytes+n>MAX_BYTES)buffers.delete(text);else bytes+=n}}
function releaseWhenIdle(){if(idleTimer!==undefined||!worker||busy)return;idleTimer=window.setTimeout(()=>{if(!busy)stopWorker()},IDLE_MS)}
export function suspendPocket(event?:Event){if(event?.type==='pagehide'||document.visibilityState!=='visible'){resetPocketScope();const c=context;context=undefined;if(c)void c.close().catch(()=>{})}}
async function pump(){if(busy||(!pocketChoice()&&previewText===undefined)||document.visibilityState!=='visible'||Date.now()<failedUntil)return;const token=epoch;busy=true;try{if(!installed){packCheck??=pocketStatus();installed=await packCheck;if(token!==epoch||!installed)return}const text=wanted.find(t=>!buffers.has(t)&&!attempted.has(t));if(!text)return;attempted.add(text);const wav=await synth(text);if(token!==epoch)return;const buffer=await ctx().decodeAudioData(wav);if(token!==epoch||!wanted.includes(text))return;if(buffer.duration>0&&buffer.length*buffer.numberOfChannels*4<=MAX_BYTES){buffers.set(text,buffer);prune()}}catch(e){if(token===epoch&&(!(e instanceof Error)||e.message!=='Texte non pris en charge'))failedUntil=Date.now()+60000}finally{if(token===epoch){busy=false;if(installed&&wanted.some(t=>!buffers.has(t)&&!attempted.has(t))&&Date.now()>=failedUntil)window.setTimeout(()=>{if(token===epoch)void pump()},100);else releaseWhenIdle()}}}
export function preparePocket(viewScope:number,texts:string[]){if(!pocketChoice())return;if(scope!==viewScope){resetPocketScope();scope=viewScope}const next=[...new Set(texts.filter(t=>t.trim()&&t.length<=MAX_TEXT))].slice(0,MAX);if(JSON.stringify(next)!==JSON.stringify(wanted)){wanted=next;attempted=new Set([...attempted].filter(t=>wanted.includes(t)));prune()}void pump()}
export function pocketPrepared(text:string){return buffers.has(text)}
export function playPocket(text:string,volume:number,rate:number,end:()=>void,fail:()=>void,preview=false){if(!pocketChoice()&&(!preview||previewText!==text))return false;const buffer=buffers.get(text);if(!buffer||!context||context.state!=='running')return false;stopPocket();const token=playing;try{const node=context.createBufferSource(),g=context.createGain();node.buffer=buffer;// Changing Web Audio playbackRate also changes pitch; use the original natural voice.
node.playbackRate.value=1;g.gain.value=Math.max(0,Math.min(1,volume));node.connect(g);g.connect(context.destination);source=node;gain=g;node.onended=()=>{if(token===playing){stopPocket();if(preview)cancelPocketPreview();end()}};node.start();return true}catch{stopPocket();fail();return true}}
export async function preparePocketSample(text:string,signal?:AbortSignal,preview=false){
 if(!pocketChoice()&&!preview)return false;
 if(!pocketChoice()){resetPocketScope();previewText=text}
 const token=epoch;resumePocketContext();let ready=false;
 try{
  if(!await pocketStatus()||token!==epoch||signal?.aborted)return false;
  installed=true;packCheck=Promise.resolve(true);wanted=[text,...wanted.filter(t=>t!==text)].slice(0,MAX);attempted.delete(text);failedUntil=0;prune();
  const deadline=Date.now()+100000;
  while(token===epoch&&!signal?.aborted&&(pocketChoice()||previewText===text)&&Date.now()<deadline){
   if(buffers.has(text)){ready=true;return true}
   if(failedUntil>Date.now()||(!busy&&attempted.has(text)&&!buffers.has(text)))return false;
   void pump();await new Promise<void>(resolve=>window.setTimeout(resolve,100));
  }
  return false
 }finally{if(!ready&&token===epoch&&previewText===text)cancelPocketPreview()}
}
