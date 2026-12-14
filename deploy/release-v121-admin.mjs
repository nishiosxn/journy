import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {normalizeKey,validateRequest,classifyFailure} from "./check-v121-admin-target.mjs";
const expected={"action":"publish-v121-admin-backend","rcSha":"3a83ecd2089e543a944343ca372f8366a4ee8876","ci":49286055036,"migration":49285899976,"plan":"free","region":"aws-eu-west-1","url":"https://brainy-armadillo-433.eu-west-1.convex.cloud","frontend":"https://journy-v11-rc1-f2p2.onrender.com","backupConfirmedByUser":true,"backupIncludesFileStorage":true,"devicesSyncedConfirmedByUser":true,"noPaymentMethod":true,"explicitUserAuthorization":true,"birthdayV3Activation":false};
try{
 const r=JSON.parse(readFileSync(process.argv[2],"utf8"));
 if(Object.keys(r).length!==Object.keys(expected).length||Object.keys(expected).some(k=>r[k]!==expected[k]))throw Error("RELEASE_REQUEST_REFUSED");
 const key=normalizeKey(process.env.CONVEX_DEPLOY_KEY);
 validateRequest({action:"dry-run-only",rcSha:r.rcSha,plan:r.plan,region:r.region,url:r.url,noPaymentMethod:r.noPaymentMethod},key);
 const env={...process.env,CONVEX_DEPLOY_KEY:key};
 for(const n of ["CONVEX_DEPLOYMENT","CONVEX_SELF_HOSTED_URL","CONVEX_SELF_HOSTED_ADMIN_KEY","CONVEX_URL","CONVEX_ACCESS_TOKEN"])delete env[n];
 const run=args=>spawnSync("./node_modules/.bin/convex",args,{env,encoding:"utf8",stdio:["ignore","pipe","pipe"],timeout:180000,maxBuffer:8*1024*1024});
 // Never output environment values. Require an authenticated successful listing and feature flags off.
 const check=run(["env","list"]);
 if(check.status!==0){console.error("Refused: environment inspection failed: "+classifyFailure(check));process.exit(1)}
 if(/^(?:JOURNY_BIRTHDAY_V3|JOURNY_LOCAL_TEST)\s*=\s*["']?true["']?\s*$/m.test(check.stdout)){console.error("Refused: unsafe feature flag enabled.");process.exit(1)}
 const dry=run(["deploy","--dry-run","--typecheck","disable","--codegen","disable"]);
 if(dry.status!==0){console.error("Refused before deploy: "+classifyFailure(dry));process.exit(1)}
 console.log("PASS exact target, user-confirmed private backup including storage, local typecheck, feature flags off and authenticated dry-run.");
 const live=run(["deploy","--typecheck","disable","--codegen","disable"]);
 if(live.status!==0){console.error("Backend deployment failed or state uncertain: "+classifyFailure(live));process.exit(1)}
 console.log("PASS pinned V1.2.1 backend deployed. No family preparation, environment change or extended activation performed.");
}catch{console.error("Release refused; no credential printed.");process.exitCode=1}
