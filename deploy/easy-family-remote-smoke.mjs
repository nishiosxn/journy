import assert from "node:assert/strict";
import {ConvexHttpClient} from "convex/browser";
import {anyApi} from "convex/server";
const cloud="https://brainy-armadillo-433.eu-west-1.convex.cloud",site=cloud.replace(/\.cloud$/,".site"),app="https://journy-v11-rc1-f2p2.onrender.com";
const http=new ConvexHttpClient(cloud);
const stage=process.argv[2];
assert.ok(["backend","full"].includes(stage),"choose backend or full");
const check=async(label,fn)=>{try{await fn();console.log("PASS "+label)}catch{console.error("FAIL "+label);process.exitCode=1;throw Error("REMOTE_SMOKE_FAILED")}};
const request=(url,options={})=>fetch(url,{...options,redirect:"error",signal:AbortSignal.timeout(15000)});
const preflight=origin=>request(site+"/photo",{method:"OPTIONS",headers:{Origin:origin,"Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"authorization,content-type"}});
await check("anonymous identity is not authenticated",async()=>assert.equal(await http.query(anyApi.auth.isAuthenticated,{}),false));
await check("anonymous family membership is absent",async()=>assert.equal(await http.query(anyApi.family.myAccess,{}),null));
await check("legacy registration without explicit standalone flag or invitation rejected",async()=>assert.rejects(()=>http.mutation(anyApi.auth.signUpWithUsernamePassword,{username:"journy_smoke_refused",password:"Fictional-password-12345!"})));
await check("incorrect invitation rejected",async()=>assert.rejects(()=>http.mutation(anyApi.auth.signUpWithUsernamePassword,{username:"journy_smoke_refused",password:"Fictional-password-12345!",code:"0".repeat(48)})));
await check("anonymous standalone account has no family data",async()=>assert.equal(await http.query(anyApi.family.myAccount,{}),null));
await check("anonymous family-code request rejected",async()=>assert.rejects(()=>http.mutation(anyApi.family.requestJoin,{code:"00000000"})));
await check("anonymous family creation refused",async()=>assert.rejects(()=>http.mutation(anyApi.family.createSpace,{name:"Fictional unauthorized request",code:"00000000"})));
await check("exact new frontend CORS",async()=>{const r=await preflight(app);assert.equal(r.status,204);assert.equal(r.headers.get("access-control-allow-origin"),app)});
for(const origin of ["https://journy-beta.onrender.com","https://unrelated.invalid","http://127.0.0.1:4173"])await check("other origins denied",async()=>{const r=await preflight(origin);assert.equal(r.status,403);assert.equal(r.headers.get("access-control-allow-origin"),null)});
await check("unauthenticated photo denied",async()=>{const r=await request(site+"/photo?family=invalid&key=fictional");assert.equal(r.status,403)});
if(stage==="full"){
 await check("new frontend and exact regional CSP",async()=>{const r=await request(app);assert.equal(r.status,200);const h=await r.text();for(const url of [cloud,cloud.replace(/^https:/,"wss:"),site])assert.ok(h.includes(url));assert.ok(!h.includes("127.0.0.1:3210"))});
 await check("test harness not publicly served",async()=>{const r=await request(app+"/tests/browser-sync.html");assert.ok([404,403].includes(r.status))});
}
console.log("PASS remote smoke suite: no accounts created; no private data or photos submitted.");
