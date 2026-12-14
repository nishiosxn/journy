import {test} from 'node:test';
import assert from 'node:assert/strict';
import {samePermission} from '../shared/permission-version.ts';
import {emptyJournal,queueEdit,applyRemote,beginContactViewRefresh,quarantinePermissionEdits,visible,resolveConflict} from '../src/sync-core.ts';
import {permitValid,OFFLINE_PERMIT_MS} from '../src/sync-vault.ts';
test('role round trip and old legacy version',()=>{assert.ok(samePermission({role:'editor'},{role:'editor',permissionVersion:0}));assert.ok(!samePermission({role:'editor'},{role:'editor',permissionVersion:2}));assert.ok(!samePermission({role:'reader'},{role:'reader',seniorOnly:true}))});
test('park edits, including photos, without replay or removal',()=>{
 const remote={kind:'event',key:'a',payload:'old',revision:1};let j=applyRemote(emptyJournal(),[remote]);
 j=queueEdit(j,{kind:'event',key:'a',payload:'offline edit'});j=queueEdit(j,{kind:'photo',key:'p',payload:'new photo'});j.photoSources={p:'data:image/jpeg;base64,ZmFrZQ=='};
 j=quarantinePermissionEdits(j);assert.equal(j.pending.length,0);assert.equal(j.conflicts.length,2);assert.equal(visible(j).get('event:a'),'old');assert.equal(j.photoSources.p,'data:image/jpeg;base64,ZmFrZQ==');assert.deepEqual(quarantinePermissionEdits(j),j);
 j=applyRemote(j,[{...remote,payload:'new remote',revision:2}]);assert.equal(j.conflicts[0].remote.payload,'new remote');
 j=resolveConflict(j,0,true);assert.equal(j.pending[0].payload,'offline edit');assert.equal(j.pending[0].base,2);
});
test('invalidate a cached permit without deleting the encrypted journal',()=>{const p={subject:'s',family:'f',role:'editor',issuedAt:1000,expiresAt:1000+OFFLINE_PERMIT_MS};const d={permit:p,journal:emptyJournal()};assert.ok(permitValid('s:f',d,1001));assert.ok(!permitValid('s:f',{...d,permitInvalidated:true},1001))});

test('refresh a projected birthday at the same revision without replaying or erasing legacy drafts',()=>{
 const b={id:'b',name:'Old',date:'2000-01-01'},rich={...b,lastName:'Family',phone:'+33000000000'};
 let j=applyRemote(emptyJournal(),[{kind:'birthday',key:'b',payload:JSON.stringify(b),revision:4}]);
 j=queueEdit(j,{kind:'birthday',key:'b',payload:JSON.stringify({...b,name:'Local'})});
 j=queueEdit(j,{kind:'message',key:'m',payload:'fictional pending message'});
 j=beginContactViewRefresh(j);
 assert.equal(j.cursor,0);assert.equal(j.pending.length,1);assert.equal(j.conflicts.length,1);assert.equal(j.conflicts[0].contactViewChange,true);
 j=applyRemote(j,[{kind:'birthday',key:'b',payload:JSON.stringify(rich),revision:4}],true);
 assert.deepEqual(JSON.parse(visible(j).get('birthday:b')),rich);
 assert.deepEqual(JSON.parse(j.conflicts[0].remote.payload),rich);
 j=resolveConflict(j,0,true);
 assert.deepEqual(JSON.parse(j.pending.find(x=>x.kind==='birthday').payload),{...rich,name:'Local'});
 assert.equal(j.pending.find(x=>x.kind==='birthday').base,4);
});

test('contact intent survives consecutive offline edits and canonical acknowledgment',()=>{
 const old={id:'b',name:'Old',date:'2000-01-01',phone:'+33000000000',lastName:'Family'};
 let j=applyRemote(emptyJournal(),[{kind:'birthday',key:'b',payload:JSON.stringify(old),revision:1}]);
 j=queueEdit(j,{kind:'birthday',key:'b',payload:JSON.stringify({...old,phone:'+33111111111'}),contactFields:['phone']});
 j=queueEdit(j,{kind:'birthday',key:'b',payload:JSON.stringify({...old,phone:'+33111111111',name:'New'})});
 assert.deepEqual(j.pending[0].contactFields,['phone']);
 const cached={...j,records:[{kind:'birthday',key:'b',payload:JSON.stringify({id:'b',name:'Old',date:'2000-01-01'}),revision:2}],pending:[]};
 const fresh=applyRemote(cached,[{kind:'birthday',key:'b',payload:JSON.stringify(old),revision:2}]);
 assert.deepEqual(JSON.parse(fresh.records[0].payload),old);
});
