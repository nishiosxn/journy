import {CALENDAR_PROTOCOL} from "../shared/calendar-protocol";
import {ConvexHttpClient} from "convex/browser";
import {anyApi} from "convex/server";
import type {Edit,RecordValue} from "./sync-core";
import {compressSharedPhoto} from "./sync-photo";
export type CommitResult={ok:true;revision:number;replayed?:boolean}|{ok:false;conflict:RecordValue};
export interface Transport {recordViewVersion?:number;photoCropVersion?:number;changes(after:number):Promise<RecordValue[]>;commit(operation:string,changes:Edit[],initialize?:boolean):Promise<CommitResult>;upload(key:string,src:string):Promise<void>;download(key:string):Promise<string>}
const localPreview=(import.meta as ImportMeta&{env?:Record<string,unknown>}).env?.VITE_JOURNY_LOCAL_TEST==="true"&&typeof location!=="undefined"&&location.origin==="http://127.0.0.1:4173";
export function deploymentUrl(input:unknown):string|null{if(typeof input!=="string")return null;try{const u=new URL(input);if(localPreview&&u.href==="http://127.0.0.1:3210/")return u.origin;if(u.protocol!=="https:"||!/^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.eu-west-1)?\.convex\.cloud$/.test(u.hostname)||u.port||u.username||u.password||u.pathname!=="/"||u.search||u.hash)return null;return u.origin}catch{return null}}
export const convexUrl=deploymentUrl((import.meta as ImportMeta&{env?:Record<string,unknown>}).env?.VITE_CONVEX_URL);
async function withPhotoTimeout<T>(run:(signal:AbortSignal)=>Promise<T>):Promise<T>{
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),30000);
 try{return await run(controller.signal)}finally{clearTimeout(timer)}
}
export function createTransport(url:string,family:string,token:()=>string|null,permissionVersion=0):Transport{
 const exact=deploymentUrl(url);if(!exact)throw Error("Configuration Convex invalide");
 const site=localPreview&&exact==="http://127.0.0.1:3210"?"http://127.0.0.1:3211":exact.replace(/\.cloud$/,".site");
 const auth=()=>{const t=token();if(!t)throw Error("AUTH_REQUIRED");return t};
 const client=()=>{const c=new ConvexHttpClient(exact);c.setAuth(auth());return c};
 const photoUrl=(key:string)=>{const u=new URL("/photo",site);u.searchParams.set("family",family);u.searchParams.set("key",key);return u.href};
 const checked=async(r:Response)=>{if(!r.ok)throw Error(r.status===401||r.status===403?"PHOTO_ACCESS_DENIED":"PHOTO_TRANSFER_FAILED");return r};
 return {recordViewVersion:CALENDAR_PROTOCOL,photoCropVersion:1,changes:after=>client().query(anyApi.family.changes,{family,after,calendarProtocol:CALENDAR_PROTOCOL,photoCropVersion:1}),commit:(operation,changes,initialize=false)=>client().mutation(anyApi.family.commit,{family,operation,changes,initialize,calendarProtocol:CALENDAR_PROTOCOL,permissionVersion,photoCropVersion:1}),
 upload:async(key,src)=>{const blob=await compressSharedPhoto(src);await withPhotoTimeout(async signal=>checked(await fetch(photoUrl(key),{method:"POST",headers:{Authorization:"Bearer "+auth(),"Content-Type":"image/jpeg"},body:blob,cache:"no-store",credentials:"omit",redirect:"error",signal})))},
 download:async key=>withPhotoTimeout(async signal=>{const r=await checked(await fetch(photoUrl(key),{headers:{Authorization:"Bearer "+auth()},cache:"no-store",credentials:"omit",redirect:"error",signal}));const b=await r.blob();if(b.type!=="image/jpeg"||b.size>500000)throw Error("INVALID_IMAGE");return await new Promise<string>((ok,fail)=>{const f=new FileReader();f.onload=()=>ok(String(f.result));f.onerror=()=>fail(f.error);f.readAsDataURL(b)})})};
}
