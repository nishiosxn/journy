import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,mkdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {preserveLiveTag} from '../deploy/preserve-live-tag.mjs';
function fixture(t){
 const root=mkdtempSync(join(tmpdir(),'journy-tag-fixture-'));
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 const remote=join(root,'remote.git'),cwd=join(root,'local');mkdirSync(cwd);
 const git=(...args)=>execFileSync('git',args,{cwd,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
 execFileSync('git',['init','--bare',remote],{stdio:'ignore'});
 git('init','-b','main');git('config','user.email','fixture@example.invalid');git('config','user.name','Fixture');
 writeFileSync(join(cwd,'fixture'),'one');git('add','.');git('commit','-m','one');const first=git('rev-parse','HEAD');
 git('remote','add','origin',remote);git('push','origin','main');
 return {cwd,git,first};
}
test('anticipatory tag is exact, idempotent and retained after main advances',t=>{
 const {cwd,git,first}=fixture(t);
 const ref=preserveLiveTag(first,cwd);assert.equal(ref,'refs/tags/backup/live-'+first);assert.equal(preserveLiveTag(first,cwd),ref);
 assert.equal(git('ls-remote','origin',ref).split(/\s+/)[0],first);
 git('commit','--allow-empty','-m','two');git('push','origin','main');
 assert.throws(()=>preserveLiveTag(first,cwd),/MAIN_MOVED/);
 assert.equal(git('ls-remote','origin',ref).split(/\s+/)[0],first);
 const next=git('rev-parse','HEAD');assert.equal(preserveLiveTag(next,cwd),'refs/tags/backup/live-'+next);
});
test('refuses to overwrite a conflicting tag',t=>{
 const {cwd,git,first}=fixture(t);git('commit','--allow-empty','-m','two');git('push','origin','main');const next=git('rev-parse','HEAD');
 const ref='refs/tags/backup/live-'+next;git('push','origin',first+':'+ref);
 assert.throws(()=>preserveLiveTag(next,cwd),/BACKUP_TAG_MISMATCH/);
 assert.equal(git('ls-remote','origin',ref).split(/\s+/)[0],first);
});
