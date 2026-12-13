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
