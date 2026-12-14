import test from 'node:test';
import assert from 'node:assert/strict';
const store=new Map([['journy-pocket-choice-v1','pocket']]);
globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
globalThis.document={baseURI:'https://fixture.invalid/',visibilityState:'visible'};
globalThis.window=globalThis;
globalThis.caches={open:async()=>({match:async()=>({json:async()=>({version:'pocket-estelle-v1',files:Array.from({length:8},(_,i)=>({path:'test-'+i}))})})})};
const workers=[],nodes=[];
class WorkerFake{constructor(){workers.push(this)}postMessage(m){this.message=m}terminate(){this.terminated=true}reply(){this.onmessage?.({data:{id:this.message.id,ok:true,audio:new ArrayBuffer(64)}})}}
class AudioFake{state='running';resume(){return Promise.resolve()}decodeAudioData(){return Promise.resolve({duration:2,length:44100,numberOfChannels:1})}createGain(){return {gain:{value:1},connect(){},disconnect(){}}}createBufferSource(){const node={playbackRate:{value:1},connect(){},disconnect(){},start(){this.started=true},stop(){this.stopped=true},onended:null};nodes.push(node);return node}}
globalThis.Worker=WorkerFake;globalThis.AudioContext=AudioFake;
const v=await import('../src/pocket-voice.ts');
const wait=async(f)=>{for(let i=0;i<100;i++){if(f())return;await new Promise(r=>setTimeout(r,5))}throw Error('timeout')};
test('prepared audio is scoped, a pending old worker cannot repopulate it, and cancel cannot complete a reminder',async()=>{
 v.preparePocket(1,['famille A','ancienne annonce']);
 await wait(()=>workers[0]?.message);
 workers[0].reply();await wait(()=>v.pocketPrepared('famille A'));
 let ended=0;assert.equal(v.playPocket('famille A',.8,.9,()=>ended++,()=>assert.fail()),true);
 assert.equal(nodes[0].playbackRate.value,1,'native Estelle pitch preserved');
 const lateEnd=nodes[0].onended;
 await wait(()=>workers[0].message.text==='ancienne annonce');
 const old=workers[0];
 v.preparePocket(2,['famille B']);
 assert.equal(v.pocketPrepared('famille A'),false);
 assert.equal(old.terminated,true);
 assert.equal(nodes[0].stopped,true);
 lateEnd();assert.equal(ended,0);
 old.reply();assert.equal(v.pocketPrepared('ancienne annonce'),false);
 assert.equal(v.playPocket('famille B',.8,.9,()=>assert.fail(),()=>assert.fail()),false);
 await wait(()=>workers[1]?.message);
 workers[1].reply();await wait(()=>v.pocketPrepared('famille B'));
 assert.equal(v.pocketPrepared('ancienne annonce'),false);
 v.preparePocket(2,['annonce modifiée']);
 assert.equal(v.pocketPrepared('famille B'),false);
 v.resetPocketScope();assert.equal(v.pocketPrepared('annonce modifiée'),false);
 assert.equal(workers.at(-1).terminated,true);
});

test('an independent audition does not select Estelle or leak into automatic playback',async()=>{
 v.choosePocket(false);const start=workers.length;
 const result=v.preparePocketSample('essai fictif',undefined,true);
 await wait(()=>workers[start]?.message);workers[start].reply();assert.equal(await result,true);
 assert.equal(v.pocketChoice(),false);
 assert.equal(v.playPocket('essai fictif',.8,1,()=>assert.fail(),()=>assert.fail()),false);
 let ended=0;assert.equal(v.playPocket('essai fictif',.8,1,()=>ended++,()=>assert.fail(),true),true);
 nodes.at(-1).onended();assert.equal(ended,1);assert.equal(v.pocketPrepared('essai fictif'),false);
 assert.equal(v.pocketChoice(),false);
});
