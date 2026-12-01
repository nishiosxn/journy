import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {spawnSync} from "node:child_process";
export function normalizeKey(raw){
 if(typeof raw!=="string"||!raw.trim())throw Error("SECRET_MISSING");
 let key=raw.trim().replace(/^(?:export\s+)?CONVEX_DEPLOY_KEY\s*=\s*/,"");
 if((key.startsWith('"')&&key.endsWith('"'))||(key.startsWith("'")&&key.endsWith("'")))key=key.slice(1,-1).trim();
 return key;
}
export function validateRequest(request, raw){
 const fail=reason=>{throw Error(reason)};
 if(!request||request.action!=="dry-run-only"||request.plan!=="free"||request.region!=="aws-eu-west-1"||request.noPaymentMethod!==true||request.rcSha!=="624790f255dfb876023ea2f35863f7abe0ef455f")fail("REQUEST_INVALID");
 if(typeof request.url!=="string"||!/^https:\/\/[a-z0-9]+(?:-[a-z0-9]+)*\.eu-west-1\.convex\.cloud$/.test(request.url))fail("URL_INVALID");
 const key=normalizeKey(raw);
 if(key.startsWith("dev:"))fail("DEVELOPMENT_KEY_REFUSED");
 if(key.startsWith("preview:"))fail("PREVIEW_KEY_REFUSED");
 if(key.startsWith("prod:")&&!key.includes("|"))fail("PRODUCTION_KEY_INCOMPLETE");
 const expected=new URL(request.url).hostname.replace(/\.eu-west-1\.convex\.cloud$/,"");
 if(key.startsWith(expected+"|"))fail("ADMIN_KEY_REFUSED");
 if(!key.startsWith("prod:")||!key.includes("|"))fail("PRODUCTION_KEY_FORMAT_MISMATCH");
 const divider=key.indexOf("|");
 if(key.slice(5,divider)!==expected)fail("DEPLOYMENT_NAME_MISMATCH");
 if(!key.slice(divider+1).trim()||/\s/.test(key)||key.slice(divider+1).includes("|"))fail("KEY_PAYLOAD_INVALID");
 return true;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const request=JSON.parse(readFileSync(process.argv[2],"utf8"));
  const key=normalizeKey(process.env.CONVEX_DEPLOY_KEY);
  validateRequest(request,key);
  console.log("PASS: user-confirmed Free/Ireland/no-payment flags and exact production key target match. Dashboard billing is not independently queried.");
  const env={...process.env,CONVEX_DEPLOY_KEY:key};
  for(const name of ["CONVEX_DEPLOYMENT","CONVEX_SELF_HOSTED_URL","CONVEX_SELF_HOSTED_ADMIN_KEY","CONVEX_URL"])delete env[name];
  // Never emit any credential or unfiltered CLI output into public logs.
  const result=spawnSync("./node_modules/.bin/convex",["deploy","--dry-run","--typecheck","enable","--codegen","enable"],{env,stdio:"ignore",timeout:180000});
  if(result.status!==0)throw Error("CLI_DRY_RUN_FAILED");
  console.log("PASS: pinned Ireland-compatible RC1 authenticated CLI dry-run completed; no real backend deploy or publication requested.");
 }catch(e){const allowed=["REQUEST_INVALID","URL_INVALID","SECRET_MISSING","PRODUCTION_KEY_FORMAT_MISMATCH","PRODUCTION_KEY_INCOMPLETE","DEVELOPMENT_KEY_REFUSED","PREVIEW_KEY_REFUSED","ADMIN_KEY_REFUSED","DEPLOYMENT_NAME_MISMATCH","KEY_PAYLOAD_INVALID","CLI_DRY_RUN_FAILED"];console.error("Refused: "+(allowed.includes(e?.message)?e.message:"PREFLIGHT_ERROR")+". No credential printed.");process.exitCode=1}
}
