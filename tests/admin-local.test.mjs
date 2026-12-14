import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {ConvexHttpClient} from 'convex/browser';
import {anyApi as api} from 'convex/server';
import {SENIOR_BIRTHDAY_ID} from '../shared/senior-profile.ts';
assert.match(readFileSync('.env.local','utf8'),/^(?:VITE_)?CONVEX_URL=http:\/\/127\.0\.0\.1:3210\/?\s*$/m);
assert.ok(!process.env.CONVEX_DEPLOY_KEY&&!process.env.CONVEX_DEPLOYMENT);
async function user(role){const name=role+'_profile_'+randomBytes(4).toString('hex'),password='Fixture-only-'+randomBytes(16).toString('hex'),c=new ConvexHttpClient('http://127.0.0.1:3210');const r=await c.mutation(api.auth.signUpWithUsernamePassword,{username:name,password,standalone:true});assert.equal(r.status,'complete');c.setAuth(r.tokens.accessToken);return {c,id:String(r.tokens.userId),name}}
const owner=await user('owner'),editor=await user('editor'),senior=await user('senior'),reader=await user('reader');
const code='QZ'+randomBytes(3).toString('hex'),family=await owner.c.mutation(api.family.createSpace,{name:'Fixture profile family',code});
for(const [u,role] of [[editor,'editor'],[senior,'senior'],[reader,'reader']]){
 assert.equal(await u.c.mutation(api.family.requestJoin,{code}),'pending');
 const r=(await owner.c.query(api.family.joinRequests,{family})).find(x=>x.name===u.name);
 assert.ok(r);await owner.c.mutation(api.family.decideJoin,{family,request:r.id,approve:true,role});
}
const write=(u,changes)=>u.c.mutation(api.family.commit,{family,operation:randomUUID(),calendarProtocol:2,changes});
const profile={kind:'birthday',key:SENIOR_BIRTHDAY_ID,base:0,payload:JSON.stringify({id:SENIOR_BIRTHDAY_ID,name:'Fictional senior',date:'1950-01-01'})};
const deny=(p,error)=>assert.rejects(p,e=>String(e).includes(error));
await deny(write(editor,[profile]),'OWNER_REQUIRED');
await deny(write(reader,[profile]),'ACCESS_DENIED');
assert.ok((await write(owner,[profile])).ok);
await deny(write(editor,[{...profile,base:1,payload:null}]),'OWNER_REQUIRED');
const permit=u=>u.c.mutation(api.family.offlinePermit,{family,calendarProtocol:2});
assert.equal((await permit(owner)).seniorProfileWrites,true);
assert.equal((await permit(editor)).seniorProfileWrites,false);
assert.equal((await permit(senior)).seniorAdd,true);
assert.equal((await permit(reader)).seniorAdd,false);
const event=(id,authorId)=>({kind:'event',key:id,base:0,payload:JSON.stringify({id,title:'Fictional appointment',date:'2027-01-04',time:'12:00',cat:'Famille',author:'Fixture',authorId,duration:60,reminder:true})});
await deny(write(senior,[event('spoof',editor.id)]),'ACCESS_DENIED');
await deny(write(senior,[{kind:'pref',key:'voice',base:0,payload:'false'}]),'ACCESS_DENIED');
const ev=event('senior-created',senior.id);
assert.ok((await write(senior,[ev])).ok);
await deny(write(senior,[{...ev,base:2,payload:null}]),'ACCESS_DENIED');
await deny(write(senior,[ev]),'ACCESS_DENIED');
await deny(write(reader,[event('reader',reader.id)]),'ACCESS_DENIED');
await deny(editor.c.mutation(api.family.setFamilyCode,{family,code:'12345678'}),'ACCESS_DENIED');
assert.equal((await owner.c.query(api.family.changes,{family,after:0,calendarProtocol:2})).length,2);
console.log('PASS profile owner-only, family admin restrictions, senior create-only, spoof/edit/delete denied, reader denied');

// Same disposable family, no production data or credentials.
await deny(editor.c.mutation(api.family.renameSpace,{family,name:'Forbidden'}),'ACCESS_DENIED');
await deny(editor.c.mutation(api.family.updateMemberName,{family,subject:owner.id,firstName:'Forbidden'}),'ACCESS_DENIED');
await owner.c.mutation(api.family.renameSpace,{family,name:'Fixture renamed family'});
assert.equal((await editor.c.query(api.family.myFamilies,{})).find(f=>f.id===family).name,'Fixture renamed family');
await owner.c.mutation(api.family.updateMemberName,{family,subject:editor.id,firstName:'New fixture',lastName:'Example'});
assert.equal((await editor.c.query(api.family.myAccount,{family})).displayName,'New fixture');
assert.equal((await editor.c.query(api.family.myAccount,{})).displayName,editor.name);
const credentials={family,username:'managed_'+randomBytes(4).toString('hex'),password:'Fixture-only-'+randomBytes(16).toString('hex'),firstName:'Test',lastName:'Relative'};
await deny(editor.c.mutation(api.auth.createProche,credentials),'ACCESS_DENIED');
assert.equal((await owner.c.mutation(api.auth.createProche,credentials)).ok,true);
assert.equal((await owner.c.query(api.family.myAccount,{})).username,owner.name);
const child=new ConvexHttpClient('http://127.0.0.1:3210');
const result=await child.mutation(api.auth.signInWithUsernamePassword,{username:credentials.username,password:credentials.password});
assert.equal(result.status,'complete');child.setAuth(result.tokens.accessToken);
assert.equal((await child.query(api.family.myFamilies,{})).find(f=>f.id===family).role,'editor');
assert.equal((await child.query(api.family.myAccount,{family})).displayName,'Test');
const count=(await owner.c.query(api.family.namedMembers,{family})).length;
try{const repeat=await owner.c.mutation(api.auth.createProche,credentials);assert.equal(repeat.ok,false)}catch(e){if(e instanceof assert.AssertionError)throw e;}
assert.equal((await owner.c.query(api.family.namedMembers,{family})).length,count);
await deny(child.mutation(api.family.renameSpace,{family,name:'Forbidden'}),'ACCESS_DENIED');
console.log('PASS family rename, scoped name, managed creation, session unchanged, duplicate and role denial');

// Contact data must never reach an incompatible client. All calls are loopback only.
const seniorWithContact={...profile,base:1,payload:JSON.stringify({id:SENIOR_BIRTHDAY_ID,name:'Fictional senior',date:'1950-01-01',lastName:'Example',phone:'+33 0 00 00 00 00'})};
const v3=(u,changes)=>u.c.mutation(api.family.commit,{family,operation:randomUUID(),calendarProtocol:3,changes});
await deny(v3(owner,[seniorWithContact]),'BIRTHDAY_CONTACTS_NOT_ENABLED');
const {execFileSync}=await import('node:child_process');
const cmd=name=>JSON.parse(execFileSync('npx',['convex','run','family:'+name,JSON.stringify({family})],{encoding:'utf8'}));
assert.equal(cmd('prepareBirthdayV3').already,false);
await deny(owner.c.query(api.family.changes,{family,after:0,calendarProtocol:2}),'CALENDAR_UPDATE_REQUIRED');
assert.equal(cmd('cancelBirthdayV3Preparation').ok,true);
assert.equal((await owner.c.query(api.family.changes,{family,after:0,calendarProtocol:2})).length,2);
cmd('prepareBirthdayV3');
assert.equal((await owner.c.mutation(api.family.offlinePermit,{family,calendarProtocol:3})).birthdayContactWrites,true);
await deny(v3(editor,[seniorWithContact]),'OWNER_REQUIRED');
assert.ok((await v3(owner,[seniorWithContact])).ok);
const records=await editor.c.query(api.family.changes,{family,after:0,calendarProtocol:3});
assert.deepEqual(JSON.parse(records.find(r=>r.key===SENIOR_BIRTHDAY_ID).payload),JSON.parse(seniorWithContact.payload));
assert.throws(()=>cmd('cancelBirthdayV3Preparation'),/BIRTHDAY_V3_ALREADY_USED/);
await deny(owner.c.mutation(api.family.offlinePermit,{family,calendarProtocol:2}),'CALENDAR_UPDATE_REQUIRED');
console.log('PASS contact gate, reversible preflight, owner-only profile, v2 blocked after activation');
