import assert from "node:assert/strict";
import { readFileSync, writeFileSync, renameSync, mkdtempSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SyncSession } from "../src/sync-session.ts";
import { readBackup } from "../src/backup.ts";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { ConvexHttpClient, ConvexClient } from "convex/browser";
import { anyApi as api } from "convex/server";

const env = readFileSync(".env.local", "utf8");
const configured = env.match(/^(?:VITE_)?CONVEX_URL=(http:\/\/(?:127\.0\.0\.1|localhost):\d+\/?)(?:\s|$)/m)?.[1];
assert.ok(configured, "Only an anonymous loopback deployment is permitted");
const url = new URL(configured);
const site = new URL(configured);
const configuredSite = env.match(/^(?:VITE_)?CONVEX_SITE_URL=(http:\/\/(?:127\.0\.0\.1|localhost):\d+\/?)(?:\s|$)/m)?.[1];
if(configuredSite) site.href=configuredSite; else site.port=String(Number(url.port)+1);
const unauth = new ConvexHttpClient(url.origin);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let ready = false;
for(let i=0;i<60;i++){
  try { await unauth.query(api.auth.isAuthenticated,{}); ready=true; break; } catch { await sleep(1000); }
}
assert.ok(ready,"Local backend not ready");
const deny = async (label, fn, reason) => {
  await assert.rejects(fn, error => String(error).includes(reason),label);
  console.log("PASS",label);
};
const codes=process.env.JOURNY_FIXTURE_OWNER_CODES.split(",");
async function user(role,code=codes.shift()){
  const c=new ConvexHttpClient(url.origin);
  const credentials={username:"journy_"+role+"_"+randomBytes(4).toString("hex"),password:randomBytes(24).toString("base64url")+"aA9!"};
  const signup=await c.mutation(api.auth.signUpWithUsernamePassword,{...credentials,code});
  assert.equal(signup.status,"complete","Fictional account creation failed");
  const signin=await c.mutation(api.auth.signInWithUsernamePassword,credentials);
  assert.equal(signin.status,"complete","Fictional login failed");
  const token=signin.tokens.accessToken;c.setAuth(token);
  assert.equal((await c.query(api.family.myAccount,{})).username,credentials.username);
  assert.ok(signin.tokens.refreshTokenExpiresAt-Date.now()>14*24*60*60*1000,"Session must remain renewable after two weeks");
  return {c,token,refreshToken:signin.tokens.refreshToken,subject:signin.tokens.userId};
}
const owner=await user("owner"),editor=await user("editor"),reader=await user("reader");
console.log("PASS three actual username/password accounts");
const family=await owner.c.mutation(api.family.create,{name:"Fictional family"});
const other=await reader.c.mutation(api.family.create,{name:"Other fictional family"});
const head=(u,f=family)=>u.c.query(api.family.head,{family:f});
const commit=(u,changes,initialize=false)=>u.c.mutation(api.family.commit,{family,operation:randomUUID(),changes,initialize});
const invitation=()=>randomBytes(24).toString("hex");
const digestOf=code=>createHash("sha256").update(code).digest("hex");
async function invite(u,role){const code=invitation();await owner.c.mutation(api.family.invite,{family,digest:digestOf(code),role});await u.c.mutation(api.family.join,{code});return code;}
await deny("unauthenticated query",()=>unauth.query(api.family.head,{family}),"AUTH_REQUIRED");
await deny("outsider cannot read",()=>head(editor),"ACCESS_DENIED");
await deny("other family isolated",()=>head(owner,other),"ACCESS_DENIED");
const used=await invite(editor,"editor");await invite(reader,"reader");
await deny("invitation cannot be reused",()=>reader.c.mutation(api.family.join,{code:used}),"INVITATION_REQUIRED");
await deny("editor cannot invite",()=>editor.c.mutation(api.family.invite,{family,digest:digestOf(invitation()),role:"reader"}),"ACCESS_DENIED");
const ev=(key,title,base=0)=>({kind:"event",key,base,payload:JSON.stringify({id:key,title,date:"2026-12-01",time:"10:00",cat:"Autre",author:"Fixture",reminder:true})});
assert.equal((await commit(owner,[ev("legacy","Imported fixture")],true)).ok,true);
await deny("initialization cannot overwrite populated family",()=>commit(owner,[ev("extra","Invalid import")],true),"MIGRATION_REQUIRES_EMPTY_FAMILY");
await deny("reader cannot commit",()=>commit(reader,[ev("reader","Forbidden")]),"ACCESS_DENIED");
const distinct=await Promise.all([commit(owner,[ev("one","Owner edit")]),commit(editor,[ev("two","Editor edit")])]);
assert.ok(distinct.every(r=>r.ok));console.log("PASS distinct simultaneous edits");
const same=await Promise.all([commit(owner,[ev("legacy","Version A",1)]),commit(editor,[ev("legacy","Version B",1)])]);
assert.equal(same.filter(r=>r.ok).length,1);assert.equal(same.filter(r=>!r.ok).length,1);console.log("PASS same-record conflict");
assert.equal(await head(reader),4);
const key="fixture-photo";
const photoUrl=(k)=>{const u=new URL("/photo",site);u.searchParams.set("family",family);u.searchParams.set("key",k);return u;};
// A fixed real one-pixel JPEG (fictional image, no family information).
const jpeg=Buffer.from("/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAF//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABBQJ//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAwEBPwF//8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAgBAgEBPwF//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQAGPwJ//8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPyF//9oADAMBAAIAAwAAABD/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oACAEDAQE/EB//xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oACAECAQE/EB//xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAE/EB//2Q==","base64");
const photo=(u,k,method="GET")=>fetch(photoUrl(k),{method,headers:{...(u?{Authorization:"Bearer "+u.token}:{}),...(method==="POST"?{"Content-Type":"image/jpeg"}:{})},...(method==="POST"?{body:jpeg}:{})});
assert.equal((await photo(reader,key,"POST")).status,403);
assert.equal((await photo(owner,key,"POST")).status,200);
assert.equal((await photo(reader,key)).status,404);
assert.equal((await photo(editor,key,"POST")).status,409);
const meta={kind:"photo",key,base:0,payload:JSON.stringify({id:key,title:"Fixture",names:"Fictional",hasImage:true})};
await deny("uncommitted photo cannot be claimed by another editor",()=>commit(editor,[meta]),"PHOTO_UPLOAD_OWNER_REQUIRED");
assert.equal((await commit(owner,[meta])).ok,true);
const got=await photo(reader,key);assert.equal(got.status,200);assert.deepEqual(Buffer.from(await got.arrayBuffer()),jpeg);
assert.equal((await photo(null,key)).status,403);
console.log("PASS actual authenticated HTTP photo transfer; bytes equal");
const modernChanges=()=>owner.c.query(api.family.changes,{family,after:0,calendarProtocol:4,photoCropVersion:1});
const modernCommit=(u,changes)=>u.c.mutation(api.family.commit,{family,operation:randomUUID(),calendarProtocol:4,photoCropVersion:1,changes});
const crop={x:30,y:16,zoom:140},photoBefore=(await modernChanges()).find(r=>r.key===key);
await deny("reader cannot set crop",()=>modernCommit(reader,[{...meta,base:photoBefore.revision,photoCrop:crop}]),"ACCESS_DENIED");
assert.equal((await modernCommit(owner,[{...meta,base:photoBefore.revision,photoCrop:crop}])).ok,true);
const cropped=(await modernChanges()).find(r=>r.key===key);
assert.deepEqual(cropped.photoCrop,crop);
const oldPhoto=(await owner.c.query(api.family.changes,{family,after:0})).find(r=>r.key===key);
assert.equal(oldPhoto.photoCrop,undefined);assert.equal(oldPhoto.payload,meta.payload);
assert.equal((await commit(editor,[{...meta,base:cropped.revision,payload:JSON.stringify({...JSON.parse(meta.payload),title:"Legacy caption"})}])).ok,true);
assert.deepEqual((await modernChanges()).find(r=>r.key===key).photoCrop,crop);
assert.deepEqual(Buffer.from(await (await photo(owner,key)).arrayBuffer()),jpeg);
console.log("PASS crop synchronized, legacy caption preserves crop, original bytes unchanged");
const live=new ConvexClient(url.origin);live.setAuth(async()=>editor.token);
let unsubscribe;
try {
  let firstResolve, secondResolve;
  const first=new Promise(r=>{firstResolve=r}),second=new Promise(r=>{secondResolve=r});
  const initial=await head(editor);
  const timeout=(p)=>Promise.race([p,new Promise((_,reject)=>{const t=setTimeout(()=>reject(Error("Realtime subscription timeout")),15000);t.unref?.()})]);
  unsubscribe=live.onUpdate(api.family.head,{family},rev=>{if(rev===initial)firstResolve();if(rev===initial+1)secondResolve();});
  await timeout(first);
  assert.equal((await commit(owner,[ev("live","Reactive fixture")])).ok,true);
  await timeout(second);
  console.log("PASS actual authenticated WebSocket subscription updates");
} finally { unsubscribe?.(); await live.close(); }
await owner.c.mutation(api.family.revoke,{family,subject:reader.subject});
await deny("revoked reader cannot read",()=>head(reader),"ACCESS_DENIED");
assert.equal((await photo(reader,key)).status,403);
console.log("PASS revoked reader cannot download");
console.log("PASS local real Convex backend smoke suite; no cloud, no personal data");

const prefs={seniorName:"Fictional senior",theme:"dark",scale:"1",palette:"forest",tomorrowHour:18,volume:50,quietStart:"22:00",quietEnd:"07:00",leadTimes:[15,60],photos:true,voice:true,messages:true,visits:false,tomorrow:true,weather:false,read:true,automatic:true,quietEnabled:true,wallMode:false,weatherPlace:null};
const fixture={events:[JSON.parse(ev("saved-event","Legacy fixture").payload)],birthdays:[{id:"saved-birthday",name:"Fictional birthday",date:"2000-01-01"}],messages:[{id:"saved-message",text:"Fictional message",author:"Fixture",date:"2026-12-01"}],members:[{id:"saved-member",name:"Fixture A",role:"Administrateur"},{name:"Legacy fixture without id",role:"Proche"}],photos:[{title:"Saved photo",names:"Fixture",src:"data:image/jpeg;base64,"+jpeg.toString("base64")}],prefs};
const backup=JSON.stringify({format:"journy-local",schema:1,data:fixture});
const legacy=readBackup(backup);
const snapshot=structuredClone(legacy);
const tmp=mkdtempSync(join(tmpdir(),"journy-local-test-")),path=join(tmp,"journal.json");
const disk={read:async()=>existsSync(path)?JSON.parse(readFileSync(path,"utf8")):undefined,write:async j=>{writeFileSync(path+".tmp",JSON.stringify(j));renameSync(path+".tmp",path)}};
const imageUrl=key=>{const u=new URL("/photo",site);u.searchParams.set("family",other);u.searchParams.set("key",key);return u;};
const transport={changes:after=>reader.c.query(api.family.changes,{family:other,after}),commit:(operation,changes,initialize=false)=>reader.c.mutation(api.family.commit,{family:other,operation,changes,initialize}),upload:async(key,src)=>{const r=await fetch(imageUrl(key),{method:"POST",headers:{Authorization:"Bearer "+reader.token,"Content-Type":"image/jpeg"},body:Buffer.from(src.split(",")[1],"base64")});assert.equal(r.status,200)},download:async key=>{const r=await fetch(imageUrl(key),{headers:{Authorization:"Bearer "+reader.token}});assert.equal(r.status,200);return "data:image/jpeg;base64,"+Buffer.from(await r.arrayBuffer()).toString("base64")}};
let online=true,display,status,session;
const make=()=>new SyncSession(transport,disk,{...prefs,theme:"light"},d=>display=d,s=>status=s,()=>online);
const until=async f=>{for(let i=0;i<200;i++){if(await f())return;await sleep(25)}throw Error("Session test timeout")};
try{
 session=make();await session.initialize(legacy);assert.deepEqual(legacy,snapshot);
 await session.open();await until(()=>status.state==="ready");
 assert.equal(display.events[0].id,"saved-event");assert.equal(display.birthdays[0].id,"saved-birthday");assert.equal(display.messages[0].id,"saved-message");assert.ok(display.members.some(m=>m.id==="saved-member"));assert.equal(display.members.length,2);assert.ok(display.members.every(m=>m.id));assert.equal(display.photos.length,1);assert.equal(display.photos[0].src,fixture.photos[0].src);assert.equal(display.prefs.theme,"light");
 const rows=await transport.changes(0);assert.equal(rows.filter(r=>r.kind==="member").length,2);assert.equal(rows.filter(r=>r.kind==="photo").length,1);assert.ok(rows.every(r=>r.kind!=="pref"||r.key!=="theme"));
 console.log("PASS actual migration of a schema-1 JSON backup including legacy member and photo ids, bytes, birthdays, local prefs and unchanged source");
 online=false;display.events[0].title="Offline persisted edit";assert.equal(await session.stage(display),true);assert.equal((await disk.read()).pending.length,1);session.close();
 session=make();await assert.rejects(()=>session.open(),/Connexion nécessaire/);assert.equal((await disk.read()).pending.length,1);session.close();
 console.log("PASS offline cold open fails closed; pending journal survives session destruction");
 online=true;session=make();await session.open();await until(async()=>!(await disk.read()).pending.length);
 const latest=(await transport.changes(0)).find(r=>r.kind==="event"&&r.key==="saved-event");assert.equal(JSON.parse(latest.payload).title,"Offline persisted edit");
 console.log("PASS pending edit persisted on disk and uploaded to real backend after authorized restart");
}finally{session?.close();rmSync(tmp,{recursive:true,force:true});}

const usage=()=>owner.c.query(api.family.photoUsage,{family});
const before=await usage();const orphan="orphan-"+randomUUID();
assert.equal((await photo(owner,orphan,"POST")).status,200);
assert.equal(await usage(),before+jpeg.length);
assert.equal((await photo(editor,orphan,"POST")).status,409);
let cleaned=false;
for(let i=0;i<60;i++){if(await usage()===before){cleaned=true;break}await sleep(500)}
assert.ok(cleaned,"Actual scheduled orphan deletion did not release quota");
const kept=await photo(owner,key);assert.equal(kept.status,200);assert.deepEqual(Buffer.from(await kept.arrayBuffer()),jpeg);
assert.equal((await photo(editor,orphan,"POST")).status,200);
console.log("PASS actual scheduled orphan cleanup released quota, retained committed image, and allowed reuse of abandoned key");

const firstPermit=await owner.c.mutation(api.family.offlinePermit,{family});
await sleep(50);
const refreshedPermit=await owner.c.mutation(api.family.offlinePermit,{family});
assert.ok(refreshedPermit.issuedAt>firstPermit.issuedAt);
assert.equal(refreshedPermit.expiresAt-refreshedPermit.issuedAt,86400000);
assert.equal(refreshedPermit.subject,owner.subject);assert.equal(refreshedPermit.role,"owner");
await deny("revoked member cannot renew offline permit",()=>reader.c.mutation(api.family.offlinePermit,{family}),"ACCESS_DENIED");
console.log("PASS fresh server-issued permit renewal and revoked-member denial");
const corsOrigin=async origin=>fetch(photoUrl(key),{method:"OPTIONS",headers:{Origin:origin,"Access-Control-Request-Method":"GET","Access-Control-Request-Headers":"authorization"}});
assert.equal((await corsOrigin("https://journy-beta.onrender.com")).status,403);
assert.equal((await corsOrigin("https://unrelated.invalid")).status,403);
const localCors=await corsOrigin("http://127.0.0.1:4173");
assert.equal(localCors.status,204);assert.equal(localCors.headers.get("access-control-allow-origin"),"http://127.0.0.1:4173");
console.log("PASS CORS denies public RC3.4 and unrelated origins, permits test loopback only");
const revoked=await user("signout");
const signedOutFamily=await revoked.c.mutation(api.family.create,{name:"Fictional logout"});
assert.equal(await revoked.c.query(api.auth.isAuthenticated,{}),true);
assert.equal(typeof revoked.refreshToken,"string");
await revoked.c.mutation(api.auth.signOut,{refreshToken:revoked.refreshToken});
assert.equal(await revoked.c.query(api.auth.isAuthenticated,{}),false);
await deny("signed-out live JWT cannot read family",()=>head(revoked,signedOutFamily),"AUTH_REQUIRED");
await deny("signed-out live JWT cannot renew permit",()=>revoked.c.mutation(api.family.offlinePermit,{family:signedOutFamily}),"AUTH_REQUIRED");
console.log("PASS server logout invalidates still-unexpired JWT for protected operations");

const invalid={username:"no_invitation_fixture",password:"Fictional-strong-password!123"};
await deny("direct API signup without invite",()=>unauth.mutation(api.auth.signUpWithUsernamePassword,invalid),"INVITATION_REQUIRED");
await deny("direct API signup with invalid invite",()=>unauth.mutation(api.auth.signUpWithUsernamePassword,{...invalid,code:"a".repeat(48)}),"INVITATION_REQUIRED");
const freshCode=invitation();await owner.c.mutation(api.family.invite,{family,digest:digestOf(freshCode),role:"reader"});
const invited=await user("invited",freshCode);
assert.equal((await invited.c.query(api.family.accessState,{family})).role,"reader");
await deny("invited reader cannot create another family",()=>invited.c.mutation(api.family.create,{name:"Forbidden"}),"OWNER_GRANT_REQUIRED");
await deny("consumed code cannot register again",()=>unauth.mutation(api.auth.signUpWithUsernamePassword,{...invalid,code:freshCode}),"INVITATION_REQUIRED");
const raceCode=invitation();await owner.c.mutation(api.family.invite,{family,digest:digestOf(raceCode),role:"editor"});
const race=await Promise.allSettled([user("race_a",raceCode),user("race_b",raceCode)]);
assert.equal(race.filter(x=>x.status==="fulfilled").length,1);assert.equal(race.filter(x=>x.status==="rejected").length,1);
console.log("PASS direct signup protected, automatic family role, one-time code and concurrent redemption");
 // Short codes replace newly generated invitations, without changing old accounts or legacy codes.
 const shortCode="7k4m9x2q";
 const shortOwner=await user("short_owner");
 const shortFamily=await shortOwner.c.mutation(api.family.create,{name:"Short code fixture"});
 await shortOwner.c.mutation(api.family.invite,{family:shortFamily,digest:digestOf(shortCode),role:"reader"});
 const shortCredentials={username:"short_fixture_"+randomBytes(4).toString("hex"),password:"Q7z!w9K2pM"};
 await deny("nine-character password refused without consuming invitation",()=>unauth.mutation(api.auth.signUpWithUsernamePassword,{...shortCredentials,password:"Q7z!w9K2p",code:shortCode}),"INVITATION_REQUIRED");
 const shortSignUp=await unauth.mutation(api.auth.signUpWithUsernamePassword,{...shortCredentials,code:shortCode.toUpperCase()});
 assert.equal(shortSignUp.status,"complete");
 const shortClient=new ConvexHttpClient(url.origin);shortClient.setAuth(shortSignUp.tokens.accessToken);
 assert.equal((await shortClient.query(api.family.accessState,{family:shortFamily})).role,"reader");
 assert.equal((await unauth.mutation(api.auth.signInWithUsernamePassword,shortCredentials)).status,"complete");
 assert.equal((await unauth.mutation(api.auth.signUpWithUsernamePassword,{...invalid,code:shortCode})).status,"error");
 const joinCode="3a7m9x2q";await shortOwner.c.mutation(api.family.invite,{family:shortFamily,digest:digestOf(joinCode),role:"editor"});
 assert.equal(await editor.c.mutation(api.family.join,{code:joinCode.toUpperCase()}),shortFamily);
 assert.equal(await reader.c.mutation(api.family.join,{code:joinCode}),null);
 console.log("PASS new eight-character invitations, case-insensitive, existing and new accounts, ten-character password, one-time use");
 const rateCode="9j7m6x2q";await shortOwner.c.mutation(api.family.invite,{family:shortFamily,digest:digestOf(rateCode),role:"reader"});
 for(let i=0;i<20;i++){const r=await unauth.mutation(api.auth.signUpWithUsernamePassword,{...invalid,code:"00000000"});assert.equal(r.status,"error")}
 assert.equal((await unauth.mutation(api.auth.signUpWithUsernamePassword,{...invalid,code:rateCode})).status,"error");
 assert.equal(await reader.c.mutation(api.family.join,{code:rateCode}),null);
 console.log("PASS shared persistent short-code attempt budget across signup and join");

for(let i=0;i<6;i++)await owner.c.mutation(api.family.invite,{family,digest:digestOf(invitation()),role:"reader"});
await deny("owner daily invitation cap",()=>owner.c.mutation(api.family.invite,{family,digest:digestOf(invitation()),role:"reader"}),"INVITE_RATE_LIMIT");

// New independent account flow. Fixtures only; the original API remains backward-compatible.
async function standalone(label){
 const c=new ConvexHttpClient(url.origin);const result=await c.mutation(api.auth.signUpWithUsernamePassword,{username:label+"_"+randomBytes(4).toString("hex"),password:"Fictional-password-1234!",standalone:true});
 assert.equal(result.status,"complete");c.setAuth(result.tokens.accessToken);return {c,subject:result.tokens.userId};
}
const simpleOwner=await standalone("simple_owner"),simpleSenior=await standalone("simple_senior"),simpleEditor=await standalone("simple_editor");
assert.deepEqual(await simpleSenior.c.query(api.family.myFamilies,{}),[]);
const chosenCode="00123456";const simpleFamily=await simpleOwner.c.mutation(api.family.createSpace,{name:"Fictional senior space",code:chosenCode});
await deny("family code cannot disclose private data anonymously",()=>unauth.mutation(api.family.requestJoin,{code:chosenCode}),"AUTH_REQUIRED");
assert.equal(await simpleSenior.c.mutation(api.family.requestJoin,{code:chosenCode}),"pending");
await deny("request is not family membership",()=>simpleSenior.c.query(api.family.head,{family:simpleFamily}),"ACCESS_DENIED");
const pending=await simpleOwner.c.query(api.family.joinRequests,{family:simpleFamily});
await simpleOwner.c.mutation(api.family.decideJoin,{family:simpleFamily,request:pending[0].id,approve:true,role:"senior"});
assert.equal((await simpleSenior.c.query(api.family.accessState,{family:simpleFamily})).seniorOnly,true);
assert.equal((await simpleSenior.c.query(api.family.accessState,{family:simpleFamily})).role,"reader");
await deny("senior cannot write shared records",()=>simpleSenior.c.mutation(api.family.commit,{family:simpleFamily,operation:randomUUID(),changes:[ev("senior-denied","Denied")]}),"ACCESS_DENIED");
const appointment=new Date(Date.now()+15*60000),ackDate=appointment.toISOString().slice(0,10),ackTime=appointment.toISOString().slice(11,16),ackKey=JSON.stringify(["ack-fixture",ackDate,ackTime,15]);
const ackEvent={kind:"event",key:"ack-fixture",base:0,payload:JSON.stringify({id:"ack-fixture",title:"Fictional acknowledgment",date:ackDate,time:ackTime,cat:"Autre",author:"Fixture",reminder:true,reminderLeads:[15]})};
assert.equal((await simpleOwner.c.mutation(api.family.commit,{family:simpleFamily,operation:randomUUID(),changes:[ackEvent]})).ok,true);
const ackArgs={family:simpleFamily,key:ackKey,confirmedAt:Date.now()},ackQuery={family:simpleFamily,event:"ack-fixture",date:ackDate,time:ackTime};
await deny("anonymous cannot acknowledge reminder",()=>unauth.mutation(api.family.acknowledgeReminder,ackArgs),"AUTH_REQUIRED");
await deny("other family cannot acknowledge reminder",()=>owner.c.mutation(api.family.acknowledgeReminder,ackArgs),"ACCESS_DENIED");
await deny("other family cannot read confirmations",()=>owner.c.query(api.family.reminderConfirmations,ackQuery),"ACCESS_DENIED");
assert.deepEqual(await simpleOwner.c.query(api.family.reminderConfirmations,ackQuery),[]);
assert.equal((await simpleSenior.c.mutation(api.family.acknowledgeReminder,{...ackArgs,key:JSON.stringify(["ack-fixture",ackDate,ackTime,30])})).accepted,false);
assert.deepEqual(await simpleSenior.c.mutation(api.family.acknowledgeReminder,ackArgs),{accepted:true,replayed:false});
assert.deepEqual(await simpleSenior.c.mutation(api.family.acknowledgeReminder,ackArgs),{accepted:true,replayed:true});
const confirmed=await simpleOwner.c.query(api.family.reminderConfirmations,ackQuery);assert.equal(confirmed.length,1);assert.equal(confirmed[0].lead,15);assert.equal(confirmed[0].confirmedAt,ackArgs.confirmedAt);
await deny("senior cannot read family receipt list",()=>simpleSenior.c.query(api.family.reminderConfirmations,ackQuery),"ACCESS_DENIED");
console.log("PASS isolated reminder acknowledgment by read-only senior, idempotent and visible to family");
assert.equal(await simpleEditor.c.mutation(api.family.requestJoin,{code:chosenCode}),"pending");
const pending2=await simpleOwner.c.query(api.family.joinRequests,{family:simpleFamily});
await simpleOwner.c.mutation(api.family.decideJoin,{family:simpleFamily,request:pending2[0].id,approve:true,role:"editor"});
assert.equal((await simpleEditor.c.query(api.family.accessState,{family:simpleFamily})).role,"editor");
assert.equal((await simpleOwner.c.query(api.family.namedMembers,{family:simpleFamily})).length,3);
await simpleOwner.c.mutation(api.family.setFamilyCode,{family:simpleFamily,code:"12345678"});
assert.equal(await simpleEditor.c.mutation(api.family.requestJoin,{code:chosenCode}),null);
assert.equal(await simpleEditor.c.mutation(api.family.requestJoin,{code:"12345678"}),"member");
console.log("PASS independent accounts, reusable numeric family code, one-time approval, senior permissions and code change");
