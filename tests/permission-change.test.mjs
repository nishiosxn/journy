import {test} from 'node:test';
import assert from 'node:assert/strict';
import {samePermission} from '../shared/permission-version.ts';
import {emptyJournal,queueEdit,applyRemote,quarantinePermissionEdits,visible,resolveConflict} from '../src/sync-core.ts';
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
