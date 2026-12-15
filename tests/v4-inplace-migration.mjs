// Rehearse a real in-place schema upgrade, with only fictitious data and loopback.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {randomBytes,randomUUID} from 'node:crypto';
import {ConvexHttpClient} from 'convex/browser';
import {anyApi as api} from 'convex/server';
assert.match(readFileSync('.env.local','utf8'),/^(?:VITE_)?CONVEX_URL=http:\/\/(?:127\.0\.0\.1|localhost):3210\/?\s*$/m);
assert.ok(!process.env.CONVEX_DEPLOY_KEY&&!process.env.CONVEX_DEPLOYMENT&&!process.env.CONVEX_SELF_HOSTED_URL);
const url='http://127.0.0.1:3210',site='http://127.0.0.1:3211';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<90;i++){try{const x=await fn();if(x)return x}catch{}await sleep(1000)}throw Error('Local backend did not become ready')}
const anon=new ConvexHttpClient(url);await until(async()=>await anon.query(api.auth.isAuthenticated,{})===false);
async function user(tag){const c=new ConvexHttpClient(url),credentials={username:'migration_'+tag+'_'+randomBytes(4).toString('hex'),password:'Fixture-'+randomBytes(16).toString('hex')};const r=await c.mutation(api.auth.signUpWithUsernamePassword,{...credentials,standalone:true});assert.equal(r.status,'complete');c.setAuth(r.tokens.accessToken);return {c,credentials,subject:String(r.tokens.userId),token:r.tokens.accessToken}}
const owner=await user('owner'),editor=await user('editor'),reader=await user('reader'),senior=await user('senior');
const code='MG'+randomBytes(3).toString('hex'),family=await owner.c.mutation(api.family.createSpace,{name:'Migration fictional family',code});
const other=await editor.c.mutation(api.family.createSpace,{name:'Second fictional family',code:'OT'+randomBytes(3).toString('hex')});
for(const [u,role] of [[editor,'editor'],[reader,'reader'],[senior,'senior']]){
 assert.equal(await u.c.mutation(api.family.requestJoin,{code}),'pending');
 const request=(await owner.c.query(api.family.joinRequests,{family})).find(x=>x.name===u.credentials.username);assert.ok(request);
 await owner.c.mutation(api.family.decideJoin,{family,request:request.id,approve:true,role});
}
const eventDate=new Date().toISOString().slice(0,10),eventTime='12:00',jpeg=Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAF//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABBQJ//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAwEBPwF//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAgEBPwF//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQAGPwJ//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPyF//9oADAMBAAIAAwAAABD/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oACAEDAQE/EB//xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oACAECAQE/EB//xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAE/EB//2Q==','base64');
const photoUrl=new URL('/photo',site);photoUrl.searchParams.set('family',family);photoUrl.searchParams.set('key','photo-fixture');
const upload=await fetch(photoUrl,{method:'POST',headers:{Authorization:'Bearer '+owner.token,'Content-Type':'image/jpeg'},body:jpeg});assert.equal(upload.status,200);
const record=(kind,key,payload)=>({kind,key,base:0,payload:JSON.stringify(payload)});
const changes=[
 record('event','event-fixture',{id:'event-fixture',title:'Fictional appointment',date:eventDate,time:eventTime,cat:'Famille',author:'Fixture',authorId:owner.subject,duration:60,reminder:true,reminderLeads:[15]}),
 record('birthday','senior-profile-birthday-v1',{id:'senior-profile-birthday-v1',name:'Fictional senior',date:'1950-01-01'}),
 record('birthday','birthday-fixture',{id:'birthday-fixture',name:'Fictional birthday',date:'2000-02-02'}),
 record('message','message-fixture',{id:'message-fixture',text:'Fictional note',author:'Fixture',authorId:editor.subject,date:eventDate}),
 record('member','member-fixture',{id:'member-fixture',name:'Fictional relative',role:'Proche'}),
 record('pref','weatherPlace',{name:'Fixture city',latitude:43,longitude:2}),
 record('photo','photo-fixture',{id:'photo-fixture',title:'Fictional photo',names:'Fixture',hasImage:true})
];
assert.ok((await owner.c.mutation(api.family.commit,{family,operation:randomUUID(),calendarProtocol:2,changes})).ok);
assert.ok((await reader.c.mutation(api.family.acknowledgeReminder,{family,key:JSON.stringify(['event-fixture',eventDate,eventTime,15]),confirmedAt:Date.now()})).accepted);
const read=(u,protocol=2)=>u.c.query(api.family.changes,{family,after:0,calendarProtocol:protocol});
const before=await read(owner),confirmArgs={family,event:'event-fixture',date:eventDate,time:eventTime},acks=await owner.c.query(api.family.reminderConfirmations,confirmArgs);
const roles=async()=> (await owner.c.query(api.family.namedMembers,{family})).map(({subject,role,name})=>({subject,role,name})).sort((a,b)=>a.subject.localeCompare(b.subject));
const beforeRoles=await roles();
const photo=async(u)=>{const r=await fetch(photoUrl,{headers:{Authorization:'Bearer '+u.token}});assert.equal(r.status,200);return Buffer.from(await r.arrayBuffer())};
assert.deepEqual(await photo(reader),jpeg);
assert.equal(before.length,7);assert.equal(acks.length,1);assert.equal(beforeRoles.length,4);
console.log('PASS populated previous backend: 4 accounts, 2 families, 7 records, 1 photo, 1 acknowledgment');
// Only local runner files are replaced; the local database and auth components stay in place.
execFileSync('git',['restore','--source='+process.env.GITHUB_SHA,'--staged','--worktree','--','convex','shared'],{stdio:'inherit'});
await until(async()=>{const p=await owner.c.mutation(api.family.offlinePermit,{family,calendarProtocol:4});return p.permissionVersion===0&&p.seniorProfileWrites===true});
for(const u of [owner,editor,reader,senior]){
 assert.equal(await u.c.query(api.auth.isAuthenticated,{}),true);
 assert.equal((await u.c.query(api.family.myAccount,{})).username,u.credentials.username);
 const again=await new ConvexHttpClient(url).mutation(api.auth.signInWithUsernamePassword,u.credentials);
 assert.equal(again.status,'complete');assert.equal(String(again.tokens.userId),u.subject);
 assert.deepEqual(await read(u,2),before);assert.deepEqual(await read(u,3),before);assert.deepEqual(await read(u,4),before);
}
assert.deepEqual(await roles(),beforeRoles);
assert.deepEqual(await owner.c.query(api.family.reminderConfirmations,confirmArgs),acks);
assert.deepEqual(await photo(reader),jpeg);
assert.equal((await editor.c.query(api.family.myFamilies,{})).some(f=>f.id===other&&f.role==='owner'),true);
await assert.rejects(owner.c.query(api.family.changes,{family:other,after:0,calendarProtocol:3}),e=>String(e).includes('ACCESS_DENIED'));
await assert.rejects(owner.c.mutation(api.family.updateMemberRole,{family,subject:editor.subject,role:'reader',expectedVersion:0}),e=>String(e).includes('ROLE_CHANGE_NOT_READY'));
assert.equal((await owner.c.mutation(api.family.offlinePermit,{family,calendarProtocol:3})).birthdayContactWrites,false);
assert.ok((await owner.c.mutation(api.family.offlinePermit,{family,calendarProtocol:2})).seniorProfileWrites);
console.log('PASS in-place upgrade: old sessions and passwords, same IDs and roles, both protocols, all records and photo bytes, reminders, family isolation, activation still locked');

const prepare=JSON.parse(execFileSync('npx',['convex','run','family:prepareBirthdayCompatibility',JSON.stringify({family})],{encoding:'utf8'}));
assert.equal(prepare.already,false);
assert.equal((await owner.c.mutation(api.family.offlinePermit,{family,calendarProtocol:4})).birthdayContactWrites,true);
assert.equal((await owner.c.mutation(api.family.offlinePermit,{family,calendarProtocol:3})).birthdayContactWrites,false);
assert.equal((await editor.c.mutation(api.family.offlinePermit,{family:other,calendarProtocol:4})).birthdayContactWrites,false);
const oldBirthday=before.find(x=>x.key==='birthday-fixture');
const payload=JSON.parse(oldBirthday.payload);
const rich={...payload,phone:'+33000000000',lastName:'Example'};
assert.ok((await owner.c.mutation(api.family.commit,{family,operation:randomUUID(),calendarProtocol:4,changes:[{kind:'birthday',key:oldBirthday.key,base:oldBirthday.revision,payload:JSON.stringify(rich),contactFields:['phone','lastName']}]})).ok);
const legacy=(await read(editor,2)).find(x=>x.key===oldBirthday.key);
assert.deepEqual(JSON.parse(legacy.payload),payload);
assert.deepEqual(JSON.parse((await read(reader,3)).find(x=>x.key===oldBirthday.key).payload),payload);
assert.ok((await editor.c.mutation(api.family.commit,{family,operation:randomUUID(),calendarProtocol:2,changes:[{kind:'birthday',key:legacy.key,base:legacy.revision,payload:JSON.stringify({...payload,name:'Legacy rename'})}]})).ok);
assert.deepEqual(JSON.parse((await read(owner,4)).find(x=>x.key===legacy.key).payload),{...rich,name:'Legacy rename'});
assert.deepEqual(await roles(),beforeRoles);
assert.deepEqual(await owner.c.query(api.family.reminderConfirmations,confirmArgs),acks);
assert.deepEqual(await photo(reader),jpeg);
for(const r of before.filter(x=>x.key!==oldBirthday.key))assert.deepEqual((await read(owner,4)).find(x=>x.key===r.key&&x.kind===r.kind),r);
console.log('PASS immediate V4 compatibility on populated prior database; existing V2/V3 clients, records and photo bytes preserved; unrelated family remains disabled');

const reveal=(u,knownCode)=>u.c.mutation(api.family.revealFamilyCode,{family,password:u.credentials.password,...(knownCode!==undefined?{knownCode}:{})});
await assert.rejects(reveal(editor),e=>String(e).includes("ACCESS_DENIED"));
assert.equal((await reveal(owner)).status,"legacy");
assert.equal((await reveal(owner,"WRONG123")).status,"invalid");
assert.equal((await reveal(owner)).status,"legacy");
assert.deepEqual(await reveal(owner,code),{status:"ok",code});
assert.deepEqual(await reveal(owner),{status:"ok",code});
assert.equal(await owner.c.query(api.family.hasFamilyCode,{family}),true);
assert.equal(await reader.c.mutation(api.family.requestJoin,{code}),"member");
const modern=(u)=>u.c.query(api.family.changes,{family,after:0,calendarProtocol:4,photoCropVersion:1});
const prior=(await modern(owner)).find(r=>r.key==="photo-fixture");
assert.equal(prior.photoCrop,null);
const crop={x:33,y:18,zoom:140};
assert.ok((await owner.c.mutation(api.family.commit,{family,operation:randomUUID(),calendarProtocol:4,photoCropVersion:1,changes:[{kind:"photo",key:prior.key,base:prior.revision,payload:prior.payload,photoCrop:crop}]})).ok);
const current=(await modern(reader)).find(r=>r.key===prior.key);
assert.deepEqual(current.photoCrop,crop);
const old=(await read(editor,2)).find(r=>r.key===prior.key);
assert.equal(old.photoCrop,undefined);
assert.ok((await editor.c.mutation(api.family.commit,{family,operation:randomUUID(),calendarProtocol:2,changes:[{kind:"photo",key:old.key,base:old.revision,payload:JSON.stringify({...JSON.parse(old.payload),title:"Legacy caption fixture"})}]})).ok);
assert.deepEqual((await modern(owner)).find(r=>r.key===prior.key).photoCrop,crop);
assert.deepEqual(await photo(reader),jpeg);
console.log("PASS legacy code enrollment without rotation, password reauthentication, legacy caption preserves crop and original bytes");
