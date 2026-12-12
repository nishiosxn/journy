// SPDX-License-Identifier: GPL-3.0-or-later
// Client-only adapter; pinned eSpeak/Piper phoneme IDs + independent ONNX inference.
import {InferenceSession,Tensor,env} from 'onnxruntime-web';
const root=new URL('./',self.location.href),nativeFetch=self.fetch.bind(self);
self.fetch=(input,init)=>{const u=new URL(typeof input==='string'||input instanceof URL?String(input):input.url,root);if(u.origin!==root.origin||!u.pathname.startsWith(root.pathname))return Promise.reject(Error('External request blocked'));return nativeFetch(input,init)};
const asset=p=>new URL(p,root).href;
let sessionPromise;
async function setup(){
 const [{default:create},cfg]=await Promise.all([import(/* @vite-ignore */ asset('runtime/phonemizer.mjs')),fetch(asset('models/fr/fr_FR/siwis/medium/fr_FR-siwis-medium.onnx.json')).then(r=>{if(!r.ok)throw Error('Missing config');return r.json()})]);
 env.wasm.numThreads=1;env.wasm.wasmPaths=asset('runtime/');
 const session=await InferenceSession.create(asset('models/fr/fr_FR/siwis/medium/fr_FR-siwis-medium.onnx'),{executionProviders:['wasm']});
 return {create,cfg,session};
}
function wav(samples,rate){
 if(!Number.isInteger(rate)||rate<8000||rate>48000||samples.length<1||samples.length>rate*180)throw Error('Invalid audio');
 const b=new ArrayBuffer(44+samples.length*2),v=new DataView(b);
 const str=(at,s)=>{for(let i=0;i<s.length;i++)v.setUint8(at+i,s.charCodeAt(i))};
 str(0,'RIFF');v.setUint32(4,b.byteLength-8,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,samples.length*2,true);
 for(let i=0;i<samples.length;i++){const x=samples[i];if(!Number.isFinite(x))throw Error('Invalid sample');v.setInt16(44+2*i,Math.round(Math.max(-1,Math.min(1,x))*(x<0?32768:32767)),true)}
 return b;
}
let running=false;
self.onmessage=async e=>{const {id,text}=e.data;if(running){self.postMessage({id,ok:false});return}running=true;try{
 if(typeof text!=='string'||!text.trim()||text.length>1200)throw Error('Invalid text');
 const {create,cfg,session}=await (sessionPromise??=setup());
 const lines=[];const m=await create({print:s=>lines.push(s),printErr:()=>{},locateFile:p=>asset('runtime/'+p)});
 const rc=m.callMain([text]);if(typeof rc==='number'&&rc!==0)throw Error('Phonemizer failed');
 const ids=JSON.parse(lines.at(-1));if(!Array.isArray(ids)||!ids.length||ids.length>12000||ids.some(x=>!Number.isInteger(x)||x<0||x>=cfg.num_symbols))throw Error('Invalid IDs');
 const inf=cfg.inference,feeds={input:new Tensor('int64',BigInt64Array.from(ids,BigInt),[1,ids.length]),input_lengths:new Tensor('int64',BigInt64Array.of(BigInt(ids.length)),[1]),scales:new Tensor('float32',Float32Array.of(inf.noise_scale,inf.length_scale,inf.noise_w),[3])};
 if(session.inputNames.includes('sid'))feeds.sid=new Tensor('int64',BigInt64Array.of(0n),[1]);
 const result=await session.run(feeds),audio=wav(result[session.outputNames[0]].data,cfg.audio.sample_rate);self.postMessage({id,ok:true,audio},[audio]);
 }catch{self.postMessage({id,ok:false})}finally{running=false}};
