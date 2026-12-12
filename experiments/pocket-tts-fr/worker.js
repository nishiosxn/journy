// Local fixed-voice inference. No family text leaves this worker.
import './runtime/ort.mjs';
import {createPocket} from './synthesis.js';
const root=new URL('./',import.meta.url),nativeFetch=self.fetch.bind(self);
self.fetch=(input,init)=>{const u=new URL(typeof input==='string'||input instanceof URL?String(input):input.url,root);if(u.origin!==root.origin||!u.pathname.startsWith(root.pathname))return Promise.reject(Error('External request blocked'));return nativeFetch(input,init)};
let session,busy=false;
self.onmessage=async e=>{const {id,text}=e.data;if(busy){self.postMessage({id,ok:false});return}busy=true;try{
 if(typeof text!=='string'||!text.trim()||text.length>500){self.postMessage({id,ok:false,unsupported:true});return}
 const engine=await(session??=createPocket());let ids;
 try{ids=engine.tokenize(text);if(!ids.length||ids.length>120)throw Error('Unsupported')}catch{self.postMessage({id,ok:false,unsupported:true});return}
 const {wave,metrics}=await engine.generate(ids);
 if(metrics.peak<.003||metrics.rms<.0001||metrics.duration<.2)throw Error('Invalid audio');
 self.postMessage({id,ok:true,audio:wave},[wave]);
 }catch{self.postMessage({id,ok:false})}finally{busy=false}};
