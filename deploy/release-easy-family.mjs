import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {spawnSync} from "node:child_process";
import {normalizeKey,validateRequest,classifyFailure} from "./check-easy-family-preflight.mjs";
const expected={action:"publish-backend",rcSha:"2f479bf90d89e77794afbb8ba339ad9f780f6900",candidateCI:48137240385,layoutCI:48137240050,plan:"free",region:"aws-eu-west-1",url:"https://brainy-armadillo-433.eu-west-1.convex.cloud",frontend:"https://journy-v11-rc1-f2p2.onrender.com",blueprint:"exs-dc7kskuq1p3s738btntg",renderSync:"exe-dcc59hmtlv9c73bmol1g",noPaymentMethod:true,billingConfirmed:true,corsConfigured:true,explicitUserAuthorization:true};
export function releaseArgs(r,raw){
 if(!r||Object.keys(expected).some(k=>r[k]!==expected[k])||Object.keys(r).some(k=>!(k in expected)))throw Error("RELEASE_REQUEST_REFUSED");
 validateRequest({action:"dry-run-only",rcSha:r.rcSha,plan:r.plan,region:r.region,url:r.url,noPaymentMethod:r.noPaymentMethod},raw);
 return {dry:["deploy","--dry-run","--typecheck","disable","--codegen","disable"],live:["deploy","--typecheck","disable","--codegen","disable"]};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const r=JSON.parse(readFileSync(process.argv[2],"utf8"));
  const key=normalizeKey(process.env.CONVEX_DEPLOY_KEY);
  const a=releaseArgs(r,key);
  const env={...process.env,CONVEX_DEPLOY_KEY:key};
  for(const name of ["CONVEX_DEPLOYMENT","CONVEX_SELF_HOSTED_URL","CONVEX_SELF_HOSTED_ADMIN_KEY","CONVEX_URL","CONVEX_ACCESS_TOKEN"])delete env[name];
  const run=args=>spawnSync("./node_modules/.bin/convex",args,{env,encoding:"utf8",stdio:["ignore","pipe","pipe"],timeout:180000,maxBuffer:8*1024*1024});
  const dry=run(a.dry);
  if(dry.status!==0){console.error("Refused before deploy: "+classifyFailure(dry));process.exit(1)}
  console.log("PASS: explicit authorization, exact release target, local typecheck and fresh dry-run.");
  const live=run(a.live);
  if(live.status!==0){console.error("Deploy command failed or state uncertain: "+classifyFailure(live));process.exit(1)}
  console.log("PASS: pinned backend deployment command completed. Remote tests still required.");
 }catch{console.error("Release refused; no credential printed.");process.exitCode=1}
}
