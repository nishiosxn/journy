// Journy experimental fixed-voice Pocket TTS renderer. No cloning or network inference.
// Model interface documented by Vincweb: export/generate_onnx.py and manifest.json.
// https://huggingface.co/Vincweb/pocket-tts-french-onnx
import {Tokenizer} from './runtime/tokenizer.mjs';
const here=new URL('./',import.meta.url);
const fetchLocal=async p=>{const u=new URL(p,here);if(u.origin!==here.origin||!u.pathname.startsWith(here.pathname))throw Error('Asset outside local scope');const r=await fetch(u,{redirect:'error'});if(!r.ok)throw Error('Missing '+p);return r;};
const half=h=>{const s=h&32768?-1:1,e=(h>>>10)&31,f=h&1023;return e===0?s*f*2**-24:e===31?f?NaN:s*Infinity:s*(1+f/1024)*2**(e-15)};
// Keep weights/preset in compact FP16; expand only the tokens and state actually used.
const halfSlice=(v,start,len)=>Float32Array.from({length:len},(_,i)=>half(v.getUint16((start+i)*2,true)));
const prod=a=>a.reduce((x,y)=>x*y,1),tensor=(type,data,dims)=>new ort.Tensor(type,data,dims),float=(dims,value=0)=>tensor('float32',new Float32Array(prod(dims)).fill(value),dims);
const dispose=o=>{for(const t of Object.values(o))t?.dispose?.()};
function rng(seed){let n=seed>>>0||1;return ()=>{n^=n<<13;n^=n>>>17;n^=n<<5;return ((n>>>0)+1)/4294967297}}
function gaussian(random){return Math.sqrt(-2*Math.log(random()))*Math.cos(2*Math.PI*random())}
// Conservative French spoken-number normalization for agenda announcements.
const small=['zéro','un','deux','trois','quatre','cinq','six','sept','huit','neuf','dix','onze','douze','treize','quatorze','quinze','seize'];
const tens={20:'vingt',30:'trente',40:'quarante',50:'cinquante',60:'soixante'};
function numberWords(n){
 if(!Number.isSafeInteger(n)||n<0||n>999999)throw Error('Unsupported number');
 if(n<17)return small[n];
 if(n<20)return 'dix-'+small[n-10];
 if(n<70){const d=Math.floor(n/10)*10,r=n%10;return tens[d]+(r===0?'':r===1?' et un':'-'+small[r]);}
 if(n<80)return 'soixante'+(n===71?' et ':'-')+numberWords(n-60);
 if(n<100)return 'quatre-vingt'+(n===80?'s':'-'+numberWords(n-80));
 if(n<1000){const h=Math.floor(n/100),r=n%100;return (h===1?'cent':small[h]+' cent')+(r?' '+numberWords(r):h>1?'s':'');}
 const k=Math.floor(n/1000),r=n%1000;return (k===1?'mille':numberWords(k).replace(/cents$/,'cent').replace(/vingts$/,'vingt')+' mille')+(r?' '+numberWords(r):'');
}
const hourWords=h=>numberWords(h).replace(/\bun$/,'une')+' heure'+(h===1?'':'s');
export function normalizeAgendaText(text){
 if(typeof text!=='string'||!text.trim()||text.length>500)throw Error('Invalid text');
 return text.normalize('NFC').trim()
  .replace(/\b([01]?\d|2[0-3])\s*(?:[hH]\s*|:\s*)([0-5]\d)\b/g,(_,h,m)=>hourWords(+h)+(+m?' '+numberWords(+m):''))
  .replace(/\b([01]?\d|2[0-3])\s*[hH]\b/g,(_,h)=>hourWords(+h))
  .replace(/\b1(?:er|ᵉʳ)\b/giu,'premier')
  .replace(/\b\d+\b/g,d=>d.length<=6&&!(d.length>1&&d[0]==='0')?numberWords(+d):Array.from(d,c=>small[+c]).join(' '));
}

export async function createPocket(){
 const manifest=await (await fetchLocal('manifest.json')).json();
 if(manifest.language!=='french'||manifest.default_voice!=='estelle'||manifest.sample_rate!==24000||manifest.latent_dim!==32||manifest.conditioning_dim!==1024)throw Error('Unexpected manifest');
 const [table,voice]=await Promise.all(['text_embeddings.f16',manifest.voices.estelle.file].map(async p=>new DataView(await (await fetchLocal(p)).arrayBuffer())));
 if(table.byteLength!==4001*1024*2)throw Error('Invalid text table');
 ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=new URL('runtime/',here).href;
 const open=key=>ort.InferenceSession.create(new URL(manifest.models[key],here).href,{executionProviders:['wasm']});
 const main=await open('flow_lm_main'),flow=await open('flow_lm_flow'),decoder=await open('mimi_decoder');
 const tokenizer=new Tokenizer(await (await fetchLocal('tokenizer.json')).json(),{});
 function tokenize(text){let prepared=normalizeAgendaText(text);for(const [a,b] of Object.entries(manifest.replace_characters))prepared=prepared.replaceAll(a,b);if(manifest.remove_semicolons)prepared=prepared.replaceAll(';',',');if(manifest.capitalize_first_letter)prepared=prepared[0].toLocaleUpperCase('fr-FR')+prepared.slice(1);if(manifest.append_terminal_punctuation&&!/[.!?…]$/u.test(prepared))prepared+='.';const ids=Array.from(tokenizer.encode(prepared).ids);if(ids.includes(0))throw Error('Unsupported French token; use system voice fallback');return ids;}
 const offsets=manifest.voices.estelle.offsets;
 const expected=manifest.flow_layers.reduce((n,l,i)=>n+2*offsets[i]*l.heads*l.head_dim,0);
 if(voice.byteLength!==expected*2)throw Error('Invalid preset length');
 function voiceState(){
  const state={};let cursor=0;
  manifest.flow_layers.forEach((l,i)=>{const dims=[2,1,offsets[i],l.heads,l.head_dim],len=prod(dims);state['cache_'+i]=tensor('float32',halfSlice(voice,cursor,len),dims);cursor+=len;state['offset_'+i]=tensor('int64',BigInt64Array.of(BigInt(offsets[i])),[1]);});return state;
 }
 function decoderState(){
  const state={};manifest.mimi_states.forEach((x,i)=>{const n=prod(x.shape);const data=x.dtype==='bool'?new Uint8Array(n).fill(x.key==='first'?1:0):x.dtype==='int64'?new BigInt64Array(n):new Float32Array(n);state['mimi_'+i]=tensor(x.dtype,data,x.shape)});return state;
 }
 function carry(state,result,names){for(const name of names){const key=name.slice(4);if(!(key in state))throw Error('Unexpected state output '+name);state[key]?.dispose?.();state[key]=result[name];}}
 async function generate(ids,seed=123){
  if(!Array.isArray(ids)||ids.length===0||ids.length>120||ids.some(i=>!Number.isInteger(i)||i<0||i>=4001))throw Error('Invalid token ids');
  const start=performance.now(),state=voiceState(),mimi=decoderState(),latents=[],audio=[],random=rng(seed);
  const empty=float([1,0,1024]);let seq=float([1,0,32]),eos=null,frames=0;
  try{
   const embeds=new Float32Array(ids.length*1024);ids.forEach((id,i)=>{for(let j=0;j<1024;j++)embeds[i*1024+j]=half(table.getUint16((id*1024+j)*2,true));});
   const text=tensor('float32',embeds,[1,ids.length,1024]);
   let out=await main.run({...state,sequence:seq,text_embeddings:text});
   seq.dispose?.();text.dispose?.();carry(state,out,main.outputNames.slice(2));out[main.outputNames[0]].dispose?.();out[main.outputNames[1]].dispose?.();
   seq=float([1,1,32],NaN);
   const maxFrames=Math.min(900,Math.ceil((ids.length/manifest.tokens_per_second+manifest.gen_seconds_padding)*manifest.frame_rate));
   const tail=manifest.frames_after_eos??4;
   for(let i=0;i<maxFrames;i++){
    out=await main.run({...state,sequence:seq,text_embeddings:empty});seq.dispose?.();carry(state,out,main.outputNames.slice(2));
    const condition=out[main.outputNames[0]],logit=out[main.outputNames[1]];if(eos===null&&i>=manifest.min_frames_before_eos&&logit.data[0]>manifest.eos_threshold)eos=i;logit.dispose?.();
    if(eos!==null&&i>=eos+tail){condition.dispose?.();break;}
    const noise=Float32Array.from({length:32},()=>gaussian(random)*Math.sqrt(manifest.temperature)),x=tensor('float32',noise,[1,32]),s=float([1,1]),t=float([1,1],1);
    const step=await flow.run({c:condition,s,t,x}),delta=step[flow.outputNames[0]],next=Float32Array.from(noise,(v,j)=>v+delta.data[j]);
    dispose({condition,x,s,t,delta});latents.push(next);seq=tensor('float32',next,[1,1,32]);frames++;
   }
   if(!frames||eos===null)throw Error('Incomplete generation');
   const generatedMs=performance.now()-start;
   let firstChunkMs=null;
   for(let i=0;i<latents.length;i+=12){
    const batch=latents.slice(i,i+12),flat=new Float32Array(batch.length*32);batch.forEach((a,j)=>flat.set(a,j*32));
    const input=tensor('float32',flat,[1,batch.length,32]),out=await decoder.run({...mimi,latent:input});input.dispose?.();
    const pcm=out[decoder.outputNames[0]];audio.push(Float32Array.from(pcm.data));pcm.dispose?.();carry(mimi,out,decoder.outputNames.slice(1));if(firstChunkMs===null)firstChunkMs=performance.now()-start;
   }
   const samples=new Float32Array(audio.reduce((n,a)=>n+a.length,0));let cursor=0;for(const a of audio){samples.set(a,cursor);cursor+=a.length}
   let peak=0,sum=0;for(const x of samples){if(!Number.isFinite(x))throw Error('Nonfinite PCM');peak=Math.max(peak,Math.abs(x));sum+=x*x}
   const duration=samples.length/manifest.sample_rate,ms=performance.now()-start;
   const wave=new ArrayBuffer(44+samples.length*2),v=new DataView(wave);const str=(i,s)=>{for(let j=0;j<s.length;j++)v.setUint8(i+j,s.charCodeAt(j))};
   str(0,'RIFF');v.setUint32(4,wave.byteLength-8,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,24000,true);v.setUint32(28,48000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,samples.length*2,true);
   for(let i=0;i<samples.length;i++)v.setInt16(44+2*i,Math.round(Math.max(-1,Math.min(1,samples[i]))*32767),true);
   return {wave,metrics:{duration,ms,generatedMs,firstChunkMs,rtf:ms/1000/duration,peak,rms:Math.sqrt(sum/samples.length),frames,eos,tokens:ids.length}};
  }finally{seq?.dispose?.();empty.dispose?.();dispose(state);dispose(mimi);}
 }
 return {generate,tokenize,speak:(text,seed)=>generate(tokenize(text),seed),release:async()=>{await main.release();await flow.release();await decoder.release()}};
}
