import {createInvitation} from "../shared/invitation";
import {ConvexHttpClient,ConvexClient} from "convex/browser";
import {anyApi as api} from "convex/server";
import {createTransport,convexUrl} from "../src/sync-transport";
import {acquireJournal,readJournal,readRawJournal,journalKeys,purgeRevokedJournals} from "../src/sync-journal";
import {project} from "../src/sync-records";
import {OFFLINE_PERMIT_MS,now} from "../src/sync-vault";
import {SyncSession,OFFLINE_GRACE_MS} from "../src/sync-session";
import {compressSharedPhoto} from "../src/sync-photo";
import {readBackup} from "../src/backup";
import type {JournyData} from "../src/types";
import {privacyChecks} from "./browser-privacy";
if(location.origin!=="http://127.0.0.1:4173"||convexUrl!=="http://127.0.0.1:3210")throw Error("Local test only");
const url=convexUrl;
const secret="Fictional-device-secret-2026";
const prefs={seniorName:"Senior fictif",theme:"light",scale:"1",palette:"forest",tomorrowHour:18,volume:50,quietStart:"22:00",quietEnd:"07:00",leadTimes:[15,60],photos:true,voice:true,messages:true,visits:false,tomorrow:true,weather:false,read:true,automatic:true,quietEnabled:true,wallMode:false,weatherPlace:null} as JournyData["prefs"];
const wait=async(f:()=>boolean|Promise<boolean>)=>{for(let i=0;i<300;i++){if(await f())return;await new Promise(r=>setTimeout(r,30))}throw Error("Condition timeout")};
const state:any={};
let session:SyncSession|undefined,lease:Awaited<ReturnType<typeof acquireJournal>>|undefined,live:ConvexClient|undefined,unsub:(()=>void)|undefined;
let advance=0,net=true,failWrite=false;
const assert=(ok:unknown,msg:string)=>{if(!ok)throw Error(msg)};
const client=(token?:string)=>{const c=new ConvexHttpClient(url);if(token)c.setAuth(token);return c};
const auth=async(name:string,signup=true,code?:string)=>{await wait(async()=>{try{await client().query(api.auth.isAuthenticated,{});return true}catch{return false}});const c=client(),credentials={username:name,password:"Fictional-test-2026-password!"+name};if(signup){const r:any=await c.mutation(api.auth.signUpWithUsernamePassword,{...credentials,...(code?{code}:{})});assert(r.status==="complete","signup failed")}const r:any=await c.mutation(api.auth.signInWithUsernamePassword,credentials);assert(r.status==="complete","signin failed");state.user={token:r.tokens.accessToken,subject:r.tokens.userId};return state.user};
const q=(name:string,args:any={})=>client(state.user?.token).query((api.family as any)[name],args);
const m=(name:string,args:any={})=>client(state.user?.token).mutation((api.family as any)[name],args);
const key=()=>state.user.subject+":"+state.family;
const source=(color:string)=>{const c=document.createElement("canvas");c.width=1900;c.height=1000;const g=c.getContext("2d")!;g.fillStyle=color;g.fillRect(0,0,c.width,c.height);g.fillStyle="white";g.font="80px sans-serif";g.fillText("FICTIONAL JOURNY",90,130);return c.toDataURL("image/png")};
const newPhoto=()=>({title:"Fixture photo",names:"Test",src:source("#235c4b")});
const stop=async(purge=false)=>{const s=session,l=lease,c=live;session=undefined;lease=undefined;live=undefined;state.data=undefined;s?.close();unsub?.();unsub=undefined;if(c)void c.close().catch(()=>{});if(l)await l.close(purge)};
const open=async(family:string,role:string,initial?:JournyData)=>{
 state.family=family;state.status=null;state.data=undefined;
 if(!net||!navigator.onLine)throw Error("Connexion nécessaire pour ouvrir un espace privé");
 const a:any=await q("accessState",{family});assert(a?.role===role,"ACCESS_DENIED");
 const permit:any=await m("offlinePermit",{family});lease=await acquireJournal(key(),secret,true);const l=lease;
 const t=createTransport(url,family,()=>state.user.token);
 const s=new SyncSession(t,{read:l.read,write:async j=>{if(failWrite){failWrite=false;throw Error("Injected IndexedDB write failure")}await l.write(j)}},prefs,d=>state.data=d,s=>{state.status=s;document.querySelector("#status")!.textContent=s.state;if(s.state==="error"&&/ACCESS_DENIED|PHOTO_ACCESS_DENIED|OFFLINE_LEASE_EXPIRED/.test(s.error??""))void stop(/ACCESS_DENIED|PHOTO_ACCESS_DENIED/.test(s.error??""))},()=>net&&navigator.onLine,role!=="reader",()=>performance.now()+advance);
 session=s;
 try{if(initial)await s.initialize(initial);await s.open();await l.authorize(permit)}catch(e){await stop();throw e}
 live=new ConvexClient(url);live.setAuth(async()=>state.user.token);
 unsub=live.onUpdate(api.family.accessState,{family},(a:any)=>{if(!a||a.role!==role){void stop(true);return}void session?.kick()});
};
const edit=async(fn:(data:JournyData)=>void)=>{assert(session&&state.data,"Session not open");const d=structuredClone(state.data);fn(d);return await session!.stage(d)};
const ev=(id:string,title:string)=>({id,title,date:"2026-12-01",time:"10:00",cat:"Autre" as const,author:"Fixture",reminder:true});
const fixture=()=>readBackup(JSON.stringify({format:"journy-local",schema:1,data:{events:[ev("initial","Initial fixture")],birthdays:[],messages:[],members:[{name:"Fictional member",role:"Administrateur"}],photos:[newPhoto()],prefs}}));
const photoResponse=async(id:string)=>fetch("http://127.0.0.1:3211/photo?family="+encodeURIComponent(state.family)+"&key="+encodeURIComponent(id),{headers:{Authorization:"Bearer "+state.user.token}});
const pixels=async(src:string)=>{const i=new Image();i.src=src;await i.decode();const c=document.createElement("canvas");c.width=c.height=1;const g=c.getContext("2d")!;g.drawImage(i,0,0);return {width:i.naturalWidth,height:i.naturalHeight,rgba:Array.from(g.getImageData(0,0,1,1).data)}};
(window as any).journy={
 auth,use:(user:any)=>state.user=user,q,m,open,stop,fixture,source,newPhoto,privacy:()=>privacyChecks(prefs),
 create:async()=>await m("create",{name:"Fictional family"}),
 invite:async(family:string,role:string,short=false)=>{const bytes=crypto.getRandomValues(new Uint8Array(24));const code=short?createInvitation():Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(code))),b=>b.toString(16).padStart(2,"0")).join("");await m("invite",{family,digest,role});return code},
 join:async(code:string)=>m("join",{code}),
 status:()=>state.status,data:()=>state.data,read:()=>readJournal(key(),secret),raw:()=>readRawJournal(key()),keys:()=>journalKeys(state.user.subject),
 net:(v:boolean)=>net=v,advance:(ms:number)=>advance+=ms,grace:OFFLINE_GRACE_MS,
 kick:()=>session?.kick(),failWrite:()=>failWrite=true,
 setTitle:(title:string)=>edit(d=>d.events.find(e=>e.id==="initial")!.title=title),
 addEvent:(id:string)=>edit(d=>d.events.push(ev(id,id))),
 replacePhoto:()=>edit(d=>d.photos[0].src=source("#8a201b")),
 deletePhoto:()=>edit(d=>d.photos.splice(0,1)),
 photoResponse:async(id:string)=>(await photoResponse(id)).status,
 photoBytes:async(id:string)=>{const r=await photoResponse(id);assert(r.ok,"photo response failed");return {size:(await r.blob()).size,type:r.headers.get("content-type")}},
 pixels,compress:async()=>{const b=await compressSharedPhoto(source("#235c4b"));return {size:b.size,type:b.type}},
 acquire:async(family:string)=>{state.family=family;lease=await acquireJournal(key());return true},
 purge:async()=>{const access:any=await q("myAccess");await purgeRevokedJournals(access.subject,access.families.map((f:any)=>f.id))},
 offlineOpen:async(family:string,role:string)=>{net=false;try{await open(family,role);return false}catch{return true}},
 unlock:async(family:string,password=secret,offset=0)=>{state.family=family;const l=await acquireJournal(key(),password,false);try{const cached=await l.offline(now()+offset);return {data:project(cached.journal,prefs,cached.journal.photoSources??{}),permit:cached.permit,pending:cached.journal.pending.length}}finally{await l.close()}},
 tamper:async()=>{const id=key(),raw:any=await readRawJournal(id),bytes=new Uint8Array(raw.ciphertext);bytes[0]^=1;const db=await new Promise<IDBDatabase>((ok,fail)=>{const r=indexedDB.open("journy-v11-sync",1);r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)});await new Promise<void>((ok,fail)=>{const tx=db.transaction("journals","readwrite");tx.objectStore("journals").put(raw,id);tx.oncomplete=()=>ok();tx.onerror=()=>fail(tx.error)});db.close()},
 permitMs:OFFLINE_PERMIT_MS,
 claimReminder:(key:string)=>lease?.claimReminder(key),releaseReminder:(key:string)=>lease?.releaseReminder(key),
 seedLegacy:async(family:string)=>{state.family=family;const db=await new Promise<IDBDatabase>((ok,fail)=>{const r=indexedDB.open("journy-v11-sync",1);r.onupgradeneeded=()=>r.result.createObjectStore("journals");r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)});await new Promise<void>((ok,fail)=>{const tx=db.transaction("journals","readwrite");tx.objectStore("journals").put({cursor:0,records:[],pending:[],conflicts:[]},key());tx.oncomplete=()=>ok();tx.onerror=()=>fail(tx.error)});db.close()},
 ready:()=>wait(()=>state.status?.state==="ready"&&state.status.pending===0),
};
