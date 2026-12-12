import test from 'node:test';
import assert from 'node:assert/strict';
const store=new Map([['journy-piper-choice-v1','piper']]);
globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
globalThis.document={baseURI:'https://fixture.invalid/',visibilityState:'visible'};
globalThis.window=globalThis;
globalThis.caches={open:async()=>({match:async()=>({json:async()=>({version:'piper-siwis-medium-pinned-v2',files:[]})})})};
const workers=[],nodes=[];
class WorkerFake{constructor(){workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(){this.onmessage?.({data:{id:this.message.id,ok:true,audio:new ArrayBuffer(64)}})}}
class AudioFake{state='running';resume(){return Promise.resolve()}decodeAudioData(){return Promise.resolve({duration:2,length:44100,numberOfChannels:1})}createGain(){return {gain:{value:1},connect(){},disconnect(){}}}createBufferSource(){const node={playbackRate:{value:1},connect(){},disconnect(){},start(){this.started=true},stop(){this.stopped=true},onended:null};nodes.push(node);return node}}
globalThis.Worker=WorkerFake;globalThis.AudioContext=AudioFake;
const v=await import('../src/piper-voice.ts');
const wait=async(f)=>{for(let i=0;i<100;i++){if(f())return;await new Promise(r=>setTimeout(r,5))}throw Error('timeout')};
test('prepared audio is scoped, a pending old worker cannot repopulate it, and cancel cannot complete a reminder',async()=>{
 v.preparePiper(1,['famille A','ancienne annonce']);
 await wait(()=>workers[0]?.message);
 workers[0].reply();await wait(()=>v.piperPrepared('famille A'));
 let ended=0;assert.equal(v.playPiper('famille A',.8,.9,()=>ended++,()=>assert.fail()),true);
 const lateEnd=nodes[0].onended;
 await wait(()=>workers[0].message.text==='ancienne annonce');
 const old=workers[0];
 v.preparePiper(2,['famille B']);
 assert.equal(v.piperPrepared('famille A'),false);
 assert.equal(old.terminated,true);
 assert.equal(nodes[0].stopped,true);
 lateEnd();assert.equal(ended,0);
 old.reply();assert.equal(v.piperPrepared('ancienne annonce'),false);
 assert.equal(v.playPiper('famille B',.8,.9,()=>assert.fail(),()=>assert.fail()),false);
 await wait(()=>workers[1]?.message);
 workers[1].reply();await wait(()=>v.piperPrepared('famille B'));
 assert.equal(v.piperPrepared('ancienne annonce'),false);
 v.preparePiper(2,['annonce modifiée']);
 assert.equal(v.piperPrepared('famille B'),false);
 v.resetPiperScope();assert.equal(v.piperPrepared('annonce modifiée'),false);
});
