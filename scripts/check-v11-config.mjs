import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
const must=(condition,message)=>{if(!condition)throw Error(message)};
export function validateConfig(env,commit){
 must(env.JOURNY_PLAN==='free','Confirm Convex Free, never Starter or paid plans');
 must(env.JOURNY_REGION==='aws-eu-west-1','Confirm Ireland deployment');
 must(env.JOURNY_NO_PAYMENT_METHOD==='confirmed','Verify no payment method in both dashboards first');
 must(env.JOURNY_STATIC_HOST==='render-free','Only an isolated free Render static site is allowed');
 must(env.VITE_JOURNY_SYNC_PREVIEW==='true','Enable private sync explicitly');
 must(!env.VITE_JOURNY_LOCAL_TEST&&!env.JOURNY_LOCAL_TEST&&!env.JOURNY_ORPHAN_TEST,'Local test flags forbidden');
 for(const k of ['CONVEX_DEPLOY_KEY','CONVEX_SELF_HOSTED_ADMIN_KEY','CONVEX_SELF_HOSTED_URL','CONVEX_DEPLOYMENT'])must(!env[k],'Backend credentials and targeting are forbidden in frontend build');
 for(const k of Object.keys(env))if(k.startsWith('VITE_'))must(['VITE_CONVEX_URL','VITE_JOURNY_SYNC_PREVIEW','VITE_JOURNY_EXTENDED_CALENDAR'].includes(k),'Unexpected public build environment variable');
 must(/^[0-9a-f]{40}$/.test(env.JOURNY_RC_SHA??'')&&env.JOURNY_RC_SHA===commit,'Build only the exact approved RC commit');
 if(env.VITE_JOURNY_EXTENDED_CALENDAR!==undefined)must(env.VITE_JOURNY_EXTENDED_CALENDAR==='true'&&env.JOURNY_EXTENDED_CALENDAR_APPROVED==='confirmed','Extended calendar build requires separate explicit approval');
 const frontend=env.JOURNY_APP_ORIGIN??'';
 must(/^https:\/\/journy-v11-[a-z0-9]+(?:-[a-z0-9]+)*\.onrender\.com$/.test(frontend),'Use a separate journy-v11-* Render origin, not public RC3.4');
 if(env.RENDER_EXTERNAL_URL)must(env.RENDER_EXTERNAL_URL===frontend,'Render origin mismatch');
 const backend=env.VITE_CONVEX_URL??'';
 must(/^https:\/\/[a-z0-9]+(?:-[a-z0-9]+)*\.eu-west-1\.convex\.cloud$/.test(backend),'Use exact approved Ireland Convex HTTPS deployment origin');
 // The strings above are local assertions, not a billing API or proof of account state.
 return {frontend,backend,site:backend.replace(/\.cloud$/,'.site'),commit,plan:'free',region:'aws-eu-west-1',deploy:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{const commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();validateConfig(process.env,commit);console.log('Journy RC1 preflight passed. No network request or deployment. Dashboard confirmations remain operator attestations.')}catch(e){console.error('Journy RC1 preflight refused: '+e.message);process.exitCode=1}
}
