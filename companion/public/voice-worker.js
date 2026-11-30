/* SPDX-License-Identifier: GPL-3.0-or-later
 * Independent local speech companion. No remote requests. */
let session,config,ready,phonemizerReady;
async function load(){
 importScripts('./voice/ort.min.js');
 // Initialize separately built GPL phonemizer, with a pinned and archived source tree.
 phonemizerReady=new Promise((resolve,reject)=>{
  self.Module={locateFile:p=>'./voice/'+p.split('/').pop(),onAbort:reason=>reject(Error(String(reason))),onRuntimeInitialized:()=>{try{if(piperPhonemizeInitialize()<=0)throw Error('eSpeak initialization failed');resolve()}catch(e){reject(e)}}};
  try{importScripts('./voice/piper-phonemize.js','./voice/piper-phonemize-wasm-main.js')}catch(e){reject(e)}
 });
 await phonemizerReady;
 ort.env.wasm.numThreads=1;
 ort.env.wasm.wasmPaths='./voice/';
 const [model,metadata]=await Promise.all([fetch('./voice/fr_FR-siwis-medium.onnx'),fetch('./voice/fr_FR-siwis-medium.onnx.json')]);
 if(!model.ok||!metadata.ok)throw Error('Voice resources unavailable');
 config=await metadata.json();
 session=await ort.InferenceSession.create(await model.arrayBuffer(),{executionProviders:['wasm']});
}
async function phonemes(text){
 const sentences=piperPhonemize(text,config.espeak.voice);
 if(!Array.isArray(sentences)||!sentences.length)throw Error('No phonemes');
 const map=config.phoneme_id_map,ids=[];
 // Piper's BOS, interspersed PAD, EOS convention using the exact voice model map.
 for(const sentence of sentences){
  if(!Array.isArray(sentence)||!sentence.length)continue;
  ids.push(...map['^'],...map['_']);
  for(const cp of sentence){const symbol=String.fromCodePoint(cp);if(map[symbol])ids.push(...map[symbol],...map['_']);}
  ids.push(...map['$']);
 }
 if(ids.length<4)throw Error('No mapped phoneme IDs');
 return ids;
}
function wav(pcm,rate){
 const b=new ArrayBuffer(44+pcm.length*2),d=new DataView(b);
 const str=(i,s)=>{for(let k=0;k<s.length;k++)d.setUint8(i+k,s.charCodeAt(k))};
 str(0,'RIFF');d.setUint32(4,b.byteLength-8,true);str(8,'WAVE');str(12,'fmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,rate,true);d.setUint32(28,rate*2,true);d.setUint16(32,2,true);d.setUint16(34,16,true);str(36,'data');d.setUint32(40,pcm.length*2,true);
 for(let i=0;i<pcm.length;i++){const x=Math.max(-1,Math.min(1,pcm[i]));d.setInt16(44+2*i,x<0?x*32768:x*32767,true)}return b;
}
self.onmessage=async({data:{id,text}})=>{try{
 const start=performance.now();ready??=load();await ready;
 const ids=await phonemes(text);
 const feeds={input:new ort.Tensor('int64',BigInt64Array.from(ids,BigInt),[1,ids.length]),input_lengths:new ort.Tensor('int64',BigInt64Array.of(BigInt(ids.length)),[1]),scales:new ort.Tensor('float32',Float32Array.of(config.inference.noise_scale,config.inference.length_scale,config.inference.noise_w),[3])};
 if(Object.keys(config.speaker_id_map||{}).length)feeds.sid=new ort.Tensor('int64',BigInt64Array.of(0n),[1]);
 const out=await session.run(feeds),pcm=out.output.data;
 if(!pcm.length||!pcm.every(Number.isFinite)||!pcm.some(x=>Math.abs(x)>0.001))throw Error('Invalid or silent PCM');
 const audio=wav(pcm,config.audio.sample_rate);
 postMessage({id,ok:true,audio,seconds:pcm.length/config.audio.sample_rate,ms:Math.round(performance.now()-start)},[audio]);
 }catch(e){postMessage({id,ok:false,error:String(e)})}};
