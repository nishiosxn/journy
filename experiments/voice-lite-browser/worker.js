import {TtsSession} from '@mintplex-labs/piper-tts-web';
// No request can leave the local asset scope. Text is never included in a URL.
const root=new URL('./',self.location.href),nativeFetch=self.fetch.bind(self);
self.fetch=(input,init)=>{const u=new URL(typeof input==='string'||input instanceof URL?String(input):input.url,root);if(u.origin!==root.origin||!u.pathname.startsWith(root.pathname))return Promise.reject(Error('External request blocked'));return nativeFetch(input,init)};
let session;
self.onmessage=async e=>{const {id,text}=e.data;try{if(typeof text!=='string'||!text.trim()||text.length>1200)throw Error('Invalid text');session??=await TtsSession.create({voiceId:'fr_FR-siwis-medium',wasmPaths:{onnxWasm:new URL('runtime/',root).href,piperData:new URL('runtime/piper_phonemize.data',root).href,piperWasm:new URL('runtime/piper_phonemize.wasm',root).href}});const blob=await session.predict(text);const audio=await blob.arrayBuffer();self.postMessage({id,ok:true,audio},[audio])}catch{self.postMessage({id,ok:false})}};
