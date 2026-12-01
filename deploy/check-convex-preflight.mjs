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
export function classifyFailure(result){
 const out=String(result.stdout??"")+"\n"+String(result.stderr??"");
 const categories=[];
 const add=(name,pattern)=>{if(pattern.test(out))categories.push(name)};
 if(result.error)categories.push(result.error.code==="ETIMEDOUT"?"PROCESS_TIMEOUT":"PROCESS_ERROR");
 add("MISSING_ENVIRONMENT_VARIABLE",/missing (?:required )?environment variable|environment variable .{0,180}(?:not set|not defined|is missing|must be set)|MissingEnvironmentVariable/i);
 add("PERMISSION_DENIED",/403|permission denied|not authorized|unauthorized|forbidden|insufficient (?:scope|permission)|does not have permission/i);
 add("AUTHENTICATION_FAILURE",/401|invalid (?:deploy key|token|credentials)|authentication failed|expired (?:token|key)|Unauthenticated/i);
 add("TYPECHECK_FAILURE",/typecheck(?:ing)? (?:failed|error)|error TS\d+|TypeScript errors/i);
 add("CODEGEN_FAILURE",/codegen (?:failed|error)|(?:failed|unable) to generate|_generated.*(?:not found|cannot find)/i);
 add("COMPONENT_FAILURE",/component.{0,80}(?:failed|not found|invalid)|(?:failed|unable) to (?:install|resolve|load) component/i);
 add("BUNDLE_FAILURE",/bundl(?:ing|e) (?:failed|error)|could not resolve|esbuild/i);
 add("NETWORK_FAILURE",/fetch failed|ECONN|ENOTFOUND|ETIMEDOUT|network error|502|503|504/i);
 add("CLI_OPTION_ERROR",/unknown option|invalid option|unexpected argument/i);
 add("CONFIGURATION_ERROR",/invalid configuration|convex\.json|could not find.*convex|project config/i);
 add("DEPLOYMENT_NOT_FOUND",/deployment.{0,80}(?:not found|does not exist)|DeploymentNotFound/i);
 add("PUSH_VALIDATION_FAILURE",/start_push|startPush|schema validation|push failed|failed to push/i);
 add("RATE_LIMIT",/429|rate limit|quota exceeded/i);
 const ts=[...new Set(out.match(/\bTS[0-9]{4}\b/g)??[])].slice(0,8);
 add("INTERACTIVE_PROMPT",/non.interactive|cannot prompt|prompt.*(?:terminal|input)|not a tty|confirmation required/i);
 add("DRY_RUN_LIMITATION",/dry.run.{0,100}(?:not supported|unsupported|cannot|not allowed)|(?:cannot|unsupported).{0,100}dry.run/i);
 add("GENERATED_FILE_REQUIRED",/generated (?:files?|code|bindings)|_generated|generate.*(?:first|before)|missing.*(?:api|dataModel)/i);
 add("AUTH_CONFIG",/auth config|auth\.config|jwt|issuer|jwks|authentication configuration/i);
 add("MISSING_DEPENDENCY",/cannot find module|module not found|missing dependency|not installed|not found in package/i);
 add("CLI_VERSION",/version.{0,80}(?:unsupported|update|required|upgrade|too old)|upgrade.{0,40}convex/i);
 // Fixed vocabulary only: never emit arbitrary CLI strings, tokens, paths, or URLs.
 const safeWords=new Set("error failed failure unable cannot could not missing invalid unsupported required expected found exists unknown recognized expired deploy deployment key production preview project team access token auth authentication authorization permission denied forbidden server client request response api command option argument config configuration environment variable variables value file directory module package dependency dependencies typescript typecheck codegen generated bindings component components schema bundle bundling push upload uploading validation validate validating dry run simulation interactive terminal tty prompt confirmation yes no local remote cloud version upgrade update install installed read write fetch network timeout connection refused status name region url https dev secret usage limit billing account stdout stderr need must use set enable disable enabled disabled before after while during check checking prepare preparing functions function skipped unsupported supported empty new existing current deploymenttype keytype expired revoked verify verification parsing parse json syntax error unexpected check".split(" "));
 const evidence=out.split(/\r?\n/).filter(line=>/error|fail|cannot|unable|missing|invalid|unsupported|not |required|prompt|denied/i.test(line)).slice(-8).map(line=>(line.toLowerCase().match(/[a-z]+/g)??[]).filter(w=>safeWords.has(w)).slice(0,20).join(" ")).filter(Boolean);
 const knownRefs=["convex/_generated/api","convex/_generated/server","convex/_generated/dataModel","./_generated/api","./_generated/server","./_generated/dataModel","@convex-dev/auth","@convex-dev/batch-worker","@convex-dev/rate-limiter","@simplewebauthn/browser","@simplewebauthn/server","password-hash-wasm","convex/server","convex/values","convex-helpers","typescript","esbuild","node_modules/.bin/convex","node_modules/convex","node:internal/modules","MODULE_NOT_FOUND","ERR_MODULE_NOT_FOUND","ERR_PACKAGE_PATH_NOT_EXPORTED","tsconfig.json","convex.config","auth.config","package.json","jose","cookie","prettier","node_modules/ws","require stack","imported from","moduleResolution"];
 const missingRefs=knownRefs.filter(ref=>out.toLowerCase().includes(ref.toLowerCase()));
 return (categories.length?categories.join(","):"UNCLASSIFIED")+(missingRefs.length?" | known module references: "+missingRefs.join(","):"")+(ts.length?" "+ts.join(","):"")+(categories.length===0&&evidence.length?" | fixed vocabulary: "+evidence.join(" / "):"");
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
  const result=spawnSync("./node_modules/.bin/convex",["deploy","--dry-run","--typecheck","disable","--codegen","disable"],{env,encoding:"utf8",stdio:["ignore","pipe","pipe"],timeout:180000,maxBuffer:8*1024*1024});
  if(result.status!==0){console.error("CLI diagnostic: "+classifyFailure(result));throw Error("CLI_DRY_RUN_FAILED");}
  console.log("PASS: pinned Ireland-compatible RC1 authenticated CLI dry-run completed; no real backend deploy or publication requested.");
 }catch(e){const allowed=["REQUEST_INVALID","URL_INVALID","SECRET_MISSING","PRODUCTION_KEY_FORMAT_MISMATCH","PRODUCTION_KEY_INCOMPLETE","DEVELOPMENT_KEY_REFUSED","PREVIEW_KEY_REFUSED","ADMIN_KEY_REFUSED","DEPLOYMENT_NAME_MISMATCH","KEY_PAYLOAD_INVALID","CLI_DRY_RUN_FAILED"];console.error("Refused: "+(allowed.includes(e?.message)?e.message:"PREFLIGHT_ERROR")+". No credential printed.");process.exitCode=1}
}
