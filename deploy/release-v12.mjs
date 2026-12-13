import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {normalizeKey,validateRequest,classifyFailure} from "./check-family-calendar-preflight.mjs";
const expected={"action":"publish-v12-backend","rcSha":"ba5c2eacd05a4b517de924a20b15017932c5a5dd","ciBrowsers":49176161628,"ciAccounts":49176161630,"plan":"free","region":"aws-eu-west-1","url":"https://brainy-armadillo-433.eu-west-1.convex.cloud","frontend":"https://journy-v11-rc1-f2p2.onrender.com","renderSync":"exe-dcfiaoff3r2c738v0q5g","backupConfirmedByUser":true,"noPaymentMethod":true,"explicitUserAuthorization":true,"extendedCalendarActivation":false,"dryRun":49176410496};
try{
 const r=JSON.parse(readFileSync(process.argv[2],"utf8"));
 if(Object.keys(r).length!==Object.keys(expected).length||Object.keys(expected).some(k=>r[k]!==expected[k]))throw Error("RELEASE_REQUEST_REFUSED");
 const key=normalizeKey(process.env.CONVEX_DEPLOY_KEY);
 validateRequest({action:"dry-run-only",rcSha:r.rcSha,plan:r.plan,region:r.region,url:r.url,noPaymentMethod:r.noPaymentMethod},key);
 const env={...process.env,CONVEX_DEPLOY_KEY:key};
 for(const n of ["CONVEX_DEPLOYMENT","CONVEX_SELF_HOSTED_URL","CONVEX_SELF_HOSTED_ADMIN_KEY","CONVEX_URL","CONVEX_ACCESS_TOKEN"])delete env[n];
 const run=args=>spawnSync("./node_modules/.bin/convex",args,{env,encoding:"utf8",stdio:["ignore","pipe","pipe"],timeout:180000,maxBuffer:8*1024*1024});
 const dry=run(["deploy","--dry-run","--typecheck","disable","--codegen","disable"]);
 if(dry.status!==0){console.error("Refused before deploy: "+classifyFailure(dry));process.exit(1)}
 console.log("PASS exact target, user-confirmed backup, full local typecheck and authenticated dry-run.");
 const live=run(["deploy","--typecheck","disable","--codegen","disable"]);
 if(live.status!==0){console.error("Backend deployment failed or state uncertain: "+classifyFailure(live));process.exit(1)}
 console.log("PASS pinned V1.2 backend deployed. No family preparation, environment change or extended activation performed.");
}catch{console.error("Release refused; no credential printed.");process.exitCode=1}
