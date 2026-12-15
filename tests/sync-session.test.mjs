import test from 'node:test';import assert from 'node:assert/strict';import {SyncSession} from '../src/sync-session.ts';import {emptyJournal,acknowledge,queueEdit,applyRemote} from '../src/sync-core.ts';
const prefs={seniorName:'Senior fictif',theme:'dark',volume:50,voiceURI:'local',weatherPlace:null,photos:true};
const event={id:'fixture',title:'Rendez-vous fictif',date:'2026-12-01',time:'10:00',cat:'Autre',author:'Test',reminder:true};
const row={kind:'event',key:'fixture',payload:JSON.stringify(event),revision:1};
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(f){for(let i=0;i<100;i++){if(f())return;await delay(5)}throw Error('Condition not met')}
test('acknowledgment keeps cursor and rebases newer same-record edit',()=>{let j=queueEdit(emptyJournal(),{kind:'event',key:'a',payload:'first'});const sent=j.pending.slice();j=queueEdit(j,{kind:'event',key:'a',payload:'second'});j=acknowledge(j,sent,2);assert.equal(j.cursor,0);assert.equal(j.pending[0].base,2);j=applyRemote(j,[{kind:'event',key:'a',payload:'first',revision:2}]);assert.equal(j.cursor,2);assert.equal(j.pending[0].payload,'second')});
test('two fictional devices, offline edit, durable journal and automatic merge',async()=>{let server=[row],rev=1,onlineA=true,da,db,ja,jb,sa,sb;const transport={changes:async after=>server.filter(r=>r.revision>after),commit:async(op,edits)=>{for(const e of edits){const old=server.find(r=>r.kind===e.kind&&r.key===e.key);if((old?.revision??0)!==e.base)return {ok:false,conflict:old}}for(const e of edits){server=server.filter(r=>r.kind!==e.kind||r.key!==e.key);server.push({kind:e.kind,key:e.key,payload:e.payload,revision:++rev})}return {ok:true,revision:rev}},upload:async()=>{},download:async()=>{throw Error('Unexpected image')}};const a=new SyncSession(transport,{read:async()=>ja,write:async j=>{ja=structuredClone(j)}},prefs,d=>da=d,s=>sa=s,()=>onlineA);const b=new SyncSession(transport,{read:async()=>jb,write:async j=>{jb=structuredClone(j)}},{...prefs,theme:'light'},d=>db=d,s=>sb=s,()=>true);await a.open();await b.open();await until(()=>sa.state==='ready'&&sb.state==='ready');onlineA=false;da.events[0].title='Modifié hors ligne';assert.equal(await a.stage(da),true);assert.equal(ja.pending.length,1);db.messages.push({id:'msg-fixture',text:'Bonjour',author:'Test',date:'2026-12-01'});assert.equal(await b.stage(db),true);await until(()=>jb.pending.length===0);onlineA=true;await a.kick();await until(()=>ja.pending.length===0);await b.kick();await until(()=>db.events[0].title==='Modifié hors ligne');assert.equal(da.messages.length,1);assert.equal(db.prefs.theme,'light');a.close();b.close()});

import {heartbeatDue,HEARTBEAT_MS,permitRefreshDue,PERMIT_REFRESH_MS} from '../src/sync-policy.ts';
import {memoryTokenStorage} from '../src/auth-memory.ts';
test('24/7 fallback heartbeat budget is 288 daily versus 5760, event-driven sync preserved',()=>{
 let last=0,calls=0;for(let t=1000;t<=86400000;t+=1000){if(heartbeatDue(last,t)){calls++;last=t}}
 assert.equal(calls,288);assert.equal(HEARTBEAT_MS,300000);assert.ok(heartbeatDue(last,last+1,true));assert.ok(!heartbeatDue(last,last+1));assert.ok(permitRefreshDue(0,PERMIT_REFRESH_MS));assert.ok(!permitRefreshDue(0,PERMIT_REFRESH_MS-1));
});
test('new authentication stores are isolated in memory and logout deletes values',()=>{const a=memoryTokenStorage(),b=memoryTokenStorage();a.setItem('test','fictional-token');assert.equal(a.getItem('test'),'fictional-token');assert.equal(b.getItem('test'),null);a.removeItem('test');assert.equal(a.getItem('test'),null)});
test('lease expiry is locally enforceable without calling transport',async()=>{let clock=0,calls=0,state;const transport={changes:async()=>{calls++;return []},commit:async()=>{throw Error('unexpected')},upload:async()=>{},download:async()=>''};const s=new SyncSession(transport,{read:async()=>emptyJournal(),write:async()=>{}},prefs,()=>{},x=>state=x,()=>true,true,()=>clock);await s.open();await delay(5);const baseline=calls;clock=16*60*1000;assert.equal(s.checkExpiry(),false);assert.equal(state.error,'OFFLINE_LEASE_EXPIRED');assert.equal(calls,baseline);s.close()});

test('legacy auth key scrub is limited to keys requested by provider',()=>{const old=new Map([['auth-token','fixture'],['journy-original','keep']]);const s=memoryTokenStorage(k=>old.delete(k));assert.equal(s.getItem('auth-token'),null);assert.equal(old.has('auth-token'),false);assert.equal(old.get('journy-original'),'keep')});

test('an acknowledged photo with missing local bytes is downloaded again without resetting the cursor',async()=>{
 const src="data:image/jpeg;base64,ZmFrZQ==",record={kind:"photo",key:"missing-fixture",payload:JSON.stringify({id:"missing-fixture",title:"Fixture",names:"Test",hasImage:true}),revision:1};
 let journal={...emptyJournal(),cursor:1,records:[record]},display,downloads=0;
 const t={changes:async()=>[],commit:async()=>{throw Error("unexpected write")},upload:async()=>{throw Error("unexpected upload")},download:async key=>{assert.equal(key,record.key);downloads++;return src}};
 const session=new SyncSession(t,{read:async()=>journal,write:async j=>{journal=structuredClone(j)}},prefs,d=>display=d,()=>{},()=>true);
 await session.open();await delay(5);assert.equal(display.photos[0].src,src);assert.equal(journal.cursor,1);assert.equal(journal.photoSources[record.key],src);assert.equal(downloads,1);session.close();
});

test('first city selection replaces a projected null default and synchronizes, changes and clears',async()=>{let server=[],rev=0,da,db,ja,jb,sa,sb;const t={changes:async after=>server.filter(r=>r.revision>after),commit:async(op,edits)=>{for(const e of edits){const old=server.find(r=>r.kind===e.kind&&r.key===e.key);assert.equal(e.base,old?.revision??0);server=server.filter(r=>r.kind!==e.kind||r.key!==e.key);server.push({kind:e.kind,key:e.key,payload:e.payload,revision:++rev})}return {ok:true,revision:rev}},upload:async()=>{},download:async()=>''};const a=new SyncSession(t,{read:async()=>ja,write:async j=>{ja=structuredClone(j)}},prefs,d=>da=d,s=>sa=s,()=>true);const b=new SyncSession(t,{read:async()=>jb,write:async j=>{jb=structuredClone(j)}},{...prefs,weatherPlace:{name:'Old private city',latitude:1,longitude:2}},d=>db=d,s=>sb=s,()=>true);try{await a.open();await b.open();await until(()=>sa.state==='ready'&&sb.state==='ready');assert.equal(db.prefs.weatherPlace,null);for(const place of [{name:'Ville fictive A',latitude:43,longitude:2},{name:'Ville fictive B',latitude:44,longitude:3},null]){da.prefs.weatherPlace=place;assert.equal(await a.stage(da),true);await until(()=>server.some(r=>r.key==='weatherPlace'&&r.payload===JSON.stringify(place))&&ja.pending.length===0);await b.kick();assert.deepEqual(db.prefs.weatherPlace,place)}assert.equal(server.length,1);assert.equal(ja.conflicts.length,0);assert.equal(jb.conflicts.length,0)}finally{a.close();b.close()}});

test('caption acknowledgment never discards a concurrently queued explicit crop reset',()=>{
 const payload=JSON.stringify({id:'photo-fixture',title:'Caption',names:'',hasImage:true});
 let j=applyRemote(emptyJournal(),[{kind:'photo',key:'photo-fixture',payload,revision:1,photoCrop:{x:40,y:20,zoom:130}}]);
 const changed=JSON.stringify({...JSON.parse(payload),title:'New caption'});
 j=queueEdit(j,{kind:'photo',key:'photo-fixture',payload:changed});
 const sent=structuredClone(j.pending);
 j=queueEdit(j,{kind:'photo',key:'photo-fixture',payload:changed,photoCrop:null});
 j=acknowledge(j,sent,2);
 assert.equal(j.pending.length,1);assert.equal(j.pending[0].photoCrop,null);assert.equal(j.pending[0].base,2);
});
