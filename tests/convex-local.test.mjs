import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { ConvexHttpClient } from "convex/browser";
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
async function user(role){
  const c=new ConvexHttpClient(url.origin);
  const credentials={username:"journy_"+role+"_"+randomBytes(4).toString("hex"),password:randomBytes(24).toString("base64url")+"aA9!"};
  const signup=await c.mutation(api.auth.signUpWithUsernamePassword,credentials);
  assert.equal(signup.status,"complete","Fictional account creation failed");
  const signin=await c.mutation(api.auth.signInWithUsernamePassword,credentials);
  assert.equal(signin.status,"complete","Fictional login failed");
  const token=signin.tokens.accessToken;c.setAuth(token);
  return {c,token,subject:signin.tokens.userId};
}
const owner=await user("owner"),editor=await user("editor"),reader=await user("reader");
console.log("PASS three actual username/password accounts");
const family=await owner.c.mutation(api.family.create,{name:"Fictional family"});
const other=await reader.c.mutation(api.family.create,{name:"Other fictional family"});
const head=(u,f=family)=>u.c.query(api.family.head,{family:f});
const commit=(u,changes,initialize=false)=>u.c.mutation(api.family.commit,{family,operation:randomUUID(),changes,initialize});
const invitation=()=>createHash("sha256").update(randomBytes(24)).digest("hex");
async function invite(u,role){const digest=invitation();await owner.c.mutation(api.family.invite,{family,digest,role});await u.c.mutation(api.family.join,{digest});return digest;}
await deny("unauthenticated query",()=>unauth.query(api.family.head,{family}),"AUTH_REQUIRED");
await deny("outsider cannot read",()=>head(editor),"ACCESS_DENIED");
await deny("other family isolated",()=>head(owner,other),"ACCESS_DENIED");
const used=await invite(editor,"editor");await invite(reader,"reader");
await deny("invitation cannot be reused",()=>reader.c.mutation(api.family.join,{digest:used}),"INVITE_EXPIRED");
await deny("editor cannot invite",()=>editor.c.mutation(api.family.invite,{family,digest:invitation(),role:"reader"}),"ACCESS_DENIED");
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
assert.equal((await photo(editor,key,"POST")).status,403);
const meta={kind:"photo",key,base:0,payload:JSON.stringify({id:key,title:"Fixture",names:"Fictional",hasImage:true})};
await deny("uncommitted photo cannot be claimed by another editor",()=>commit(editor,[meta]),"PHOTO_UPLOAD_OWNER_REQUIRED");
assert.equal((await commit(owner,[meta])).ok,true);
const got=await photo(reader,key);assert.equal(got.status,200);assert.deepEqual(Buffer.from(await got.arrayBuffer()),jpeg);
assert.equal((await photo(null,key)).status,403);
console.log("PASS actual authenticated HTTP photo transfer; bytes equal");
await owner.c.mutation(api.family.revoke,{family,subject:reader.subject});
await deny("revoked reader cannot read",()=>head(reader),"ACCESS_DENIED");
assert.equal((await photo(reader,key)).status,403);
console.log("PASS revoked reader cannot download");
console.log("PASS local real Convex backend smoke suite; no cloud, no personal data");
