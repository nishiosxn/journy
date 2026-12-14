import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const publicOrigin='https://journy-v11-rc1-f2p2.onrender.com/';
const service='srv-dc7lt6ei0phs73dgd5ag';
const target='brainy-armadillo-433';
export function sha(value){if(typeof value!=='string'||!/^[a-f0-9]{40}$/.test(value))throw Error('INVALID_SHA');return value}
export function backendChanged(paths){return paths.some(p=>/^(convex\/|shared\/|package(?:-lock)?\.json$|convex\.json$|\.npmrc$|patches\/)/.test(p))}
export function renderHook(raw,revision){
 const u=new URL(raw);
 if(u.origin!=='https://api.render.com'||u.pathname!=='/deploy/'+service||u.username||u.password||u.hash||u.searchParams.getAll('key').length!==1||!u.searchParams.get('key')||[...u.searchParams.keys()].some(k=>k!=='key'))throw Error('RENDER_HOOK_TARGET_INVALID');
 u.searchParams.set('ref',sha(revision));return u;
}
export function convexKey(raw){
 if(typeof raw!=='string')throw Error('CONVEX_KEY_MISSING');
 const key=raw.trim();
 if(!new RegExp('^prod:'+target+'\\|[^\\s|]+$').test(key))throw Error('CONVEX_KEY_TARGET_INVALID');
 return key;
}
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
const get=async path=>{const r=await fetch(new URL(path,publicOrigin),{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('PUBLIC_READ_FAILED');return r};
export async function liveRevision(){return sha((await (await get('release.json?check='+Date.now())).json()).revision)}
function mainIs(candidate){assert.equal(git('rev-parse','HEAD'),sha(candidate));assert.equal(git('ls-remote','origin','refs/heads/main').split(/\s+/)[0],candidate,'MAIN_MOVED')}
function verifyBase(candidate,previous){sha(previous);mainIs(candidate);execFileSync('git',['merge-base','--is-ancestor',previous,candidate],{stdio:'ignore'});return backendChanged(git('diff','--name-only',previous,candidate).split('\n'))}
const runConvex=(args,key)=>{
 const env={...process.env,CONVEX_DEPLOY_KEY:key};
 for(const n of ['CONVEX_DEPLOYMENT','CONVEX_SELF_HOSTED_URL','CONVEX_SELF_HOSTED_ADMIN_KEY','CONVEX_URL','CONVEX_ACCESS_TOKEN','JOURNY_RENDER_DEPLOY_HOOK'])delete env[n];
 const r=spawnSync('./node_modules/.bin/convex',args,{env,encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:180000,maxBuffer:8*1024*1024});
 if(r.status!==0)throw Error(args.includes('--dry-run')?'CONVEX_DRY_RUN_FAILED':'CONVEX_DEPLOY_FAILED_OR_UNCERTAIN');
};
async function cli(){
 const [mode,candidate,previous]=process.argv.slice(2);
 if(mode==='inspect'){
  mainIs(candidate);const live=await liveRevision();const backend=verifyBase(candidate,live);
  // Only fixed booleans and public SHA go to the workflow output.
  console.log('previous='+live+'\nbackend='+backend);return;
 }
 if(mode==='verify'){assert.equal(await liveRevision(),previous,'LIVE_CHANGED');verifyBase(candidate,previous);return}
 if(mode==='check-hook'){renderHook(process.env.JOURNY_RENDER_DEPLOY_HOOK,candidate);console.log('PASS Render hook target');return}
 if(mode==='backend'){
  assert.equal(await liveRevision(),previous,'LIVE_CHANGED');assert.ok(verifyBase(candidate,previous),'BACKEND_NOT_CHANGED');
  const key=convexKey(process.env.CONVEX_DEPLOY_KEY);
  runConvex(['deploy','--dry-run','--typecheck','disable','--codegen','disable'],key);
  mainIs(candidate);assert.equal(await liveRevision(),previous,'LIVE_CHANGED');
  runConvex(['deploy','--typecheck','disable','--codegen','disable'],key);
  console.log('PASS exact Convex backend deployed; no activation, no env mutation');return;
 }
 if(mode==='render'){
  assert.equal(await liveRevision(),previous,'LIVE_CHANGED');verifyBase(candidate,previous);
  const u=renderHook(process.env.JOURNY_RENDER_DEPLOY_HOOK,candidate);
  const r=await fetch(u,{method:'POST',redirect:'error',signal:AbortSignal.timeout(20000)});
  if(r.status!==200&&r.status!==202)throw Error('RENDER_TRIGGER_FAILED');
  console.log('PASS Render accepted exact candidate');
  return;
 }
 if(mode==='await-live'){
  sha(candidate);
  for(let i=0;i<60;i++){try{if(await liveRevision()===candidate){console.log('PASS exact public release');return}}catch{}await new Promise(r=>setTimeout(r,5000))}
  throw Error('PUBLIC_RELEASE_NOT_CONFIRMED');
 }
 throw Error('UNKNOWN_MODE');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){try{await cli()}catch{console.error('Release stopped: '+process.argv[2]+' failed or state uncertain. Inspect provider dashboard before retrying. No secret output.');process.exitCode=1}}
