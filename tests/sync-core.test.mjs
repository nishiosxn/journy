import test from 'node:test';import assert from 'node:assert/strict';import {emptyJournal,queueEdit,applyRemote,resolveConflict,visible,SHARED_PREFS} from '../src/sync-core.ts';
test('offline edits coalesce and keep original base revision',()=>{let j=applyRemote(emptyJournal(),[{kind:'event',key:'a',payload:'old',revision:4}]);j=queueEdit(j,{kind:'event',key:'a',payload:'one'});j=queueEdit(j,{kind:'event',key:'a',payload:'two'});assert.deepEqual(j.pending,[{kind:'event',key:'a',payload:'two',base:4}]);});
test('independent changes merge without losing offline edit',()=>{let j=queueEdit(emptyJournal(),{kind:'event',key:'a',payload:'local'});j=applyRemote(j,[{kind:'message',key:'b',payload:'remote',revision:1}]);assert.equal(visible(j).get('event:a'),'local');assert.equal(visible(j).get('message:b'),'remote');});
test('conflict preserves both versions and can explicitly rebase',()=>{let j=queueEdit(emptyJournal(),{kind:'event',key:'a',payload:'local'});j=applyRemote(j,[{kind:'event',key:'a',payload:'remote',revision:1}]);assert.equal(j.conflicts.length,1);assert.equal(j.conflicts[0].local.payload,'local');j=resolveConflict(j,0,true);assert.equal(j.pending[0].base,1);});
test('acknowledged edits are removed, deletion is tombstone, replay ignored',()=>{let j=queueEdit(emptyJournal(),{kind:'photo',key:'a',payload:null});j=applyRemote(j,[{kind:'photo',key:'a',payload:null,revision:4}]);j=applyRemote(j,[{kind:'photo',key:'a',payload:'old',revision:3}]);assert.equal(j.pending.length,0);assert.equal(visible(j).get('photo:a'),null);assert.equal(j.cursor,4);});
test('device voice and wall settings do not sync',()=>{for(const k of ['voiceURI','voiceRate','volume','wallMode','theme','scale'])assert.ok(!SHARED_PREFS.includes(k));});

// Framing metadata stays outside the legacy photo payload and survives caption writes.
test('photo crop refresh, queued caption and conflict retain explicit crop intent',()=>{
 const payload=JSON.stringify({id:'photo-fixture',title:'Fixture',names:'',hasImage:true}),crop={x:22,y:17,zoom:130},other={x:80,y:70,zoom:150};
 let j=applyRemote(emptyJournal(),[{kind:'photo',key:'photo-fixture',payload,revision:1}]);
 j=applyRemote(j,[{kind:'photo',key:'photo-fixture',payload,revision:1,photoCrop:crop}]);assert.deepEqual(j.records[0].photoCrop,crop);
 j=queueEdit(j,{kind:'photo',key:'photo-fixture',payload,photoCrop:other});
 const caption=JSON.stringify({...JSON.parse(payload),title:'Caption'});j=queueEdit(j,{kind:'photo',key:'photo-fixture',payload:caption});assert.deepEqual(j.pending[0].photoCrop,other);
 j=applyRemote(j,[{kind:'photo',key:'photo-fixture',payload:caption,revision:2,photoCrop:crop}]);assert.equal(j.pending.length,0);assert.equal(j.conflicts.length,1);assert.deepEqual(j.conflicts[0].local.photoCrop,other);
});
