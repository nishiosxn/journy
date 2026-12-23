import {cloneData} from "./clone-data.ts";
import {quarantinePermissionEdits,type Journal} from "./sync-core";
import {samePermission} from "../shared/permission-version";
import {derive,seal,unseal,isEnvelope,checkSecret,permitValid,now,type Envelope,type VaultData,type Permit} from "./sync-vault";
import {rememberedKey,rememberKey,forgetKey} from "./trusted-device";
const DB="journy-v11-sync";
function open(){return new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore("journals");r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error("Stockage bloqué"));});}
export async function readRawJournal(id:string):Promise<unknown>{const db=await open();try{return await new Promise((ok,fail)=>{const r=db.transaction("journals").objectStore("journals").get(id);r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)})}finally{db.close()}}
async function put(id:string,envelope:Envelope){const db=await open();try{await new Promise<void>((ok,fail)=>{const t=db.transaction("journals","readwrite");t.objectStore("journals").put(envelope,id);t.oncomplete=()=>ok();t.onerror=()=>fail(t.error);t.onabort=()=>fail(t.error)})}finally{db.close()}}
export async function deleteJournal(key:string){const db=await open();try{await new Promise<void>((ok,fail)=>{const t=db.transaction("journals","readwrite");t.objectStore("journals").delete(key);t.oncomplete=()=>ok();t.onerror=()=>fail(t.error);t.onabort=()=>fail(t.error)})}finally{db.close()}}
export async function journalKeys(subject?:string):Promise<string[]>{const db=await open();try{return await new Promise((ok,fail)=>{const r=db.transaction("journals").objectStore("journals").getAllKeys();r.onsuccess=()=>ok(r.result.filter((k):k is string=>typeof k==="string"&&(!subject||k.startsWith(subject+":"))));r.onerror=()=>fail(r.error)})}finally{db.close()}}
export async function offlineKeys(){const keys=await journalKeys();const found=await Promise.all(keys.map(async k=>isEnvelope(await readRawJournal(k))?k:null));return found.filter((k):k is string=>k!==null)}
export async function readJournal(id:string,secret:string):Promise<Journal|undefined>{const raw=await readRawJournal(id);if(raw===undefined)return undefined;if(!isEnvelope(raw))throw Error("VAULT_LEGACY_LOCKED");return (await unseal(id,await derive(secret,raw.salt),raw)).journal}
export type JournalLease={read:()=>Promise<Journal|undefined>;write:(j:Journal)=>Promise<void>;authorize:(permit:Permit)=>Promise<void>;preparePermissions:(permit:Permit)=>Promise<void>;invalidatePermit:()=>Promise<void>;claimReminder:(key:string)=>Promise<boolean>;releaseReminder:(key:string)=>Promise<void>;queueAcknowledgment:(key:string,at:number)=>Promise<void>;pendingAcknowledgments:()=>Promise<Record<string,number>>;removeAcknowledgment:(key:string)=>Promise<void>;offline:(clock?:number)=>Promise<{journal:Journal;permit:Permit}>;close:(purge?:boolean)=>Promise<void>};
// Preserve inaccessible ciphertext separately before replacing the local cache. No cloud writes.
async function archiveLockedJournal(id:string,raw:Envelope,key?:CryptoKey){
 const db=await new Promise<IDBDatabase>((ok,fail)=>{const r=indexedDB.open("journy-v11-recovery",1);r.onupgradeneeded=()=>r.result.createObjectStore("archives");r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error);r.onblocked=()=>fail(Error("Stockage bloqué"))});
 try{await new Promise<void>((ok,fail)=>{const t=db.transaction("archives","readwrite");t.objectStore("archives").add({id,raw,key,createdAt:Date.now()},crypto.randomUUID());t.oncomplete=()=>ok();t.onerror=()=>fail(t.error);t.onabort=()=>fail(t.error)})}finally{db.close()}
}
export async function acquireJournal(id:string,secret?:string,onlineAuthorized=false,remember=false,recover=false):Promise<JournalLease>{
 if(recover&&(!onlineAuthorized||!remember||secret!==undefined))throw Error("ACCESS_DENIED");
 if(!navigator.locks)throw Error("JOURNAL_LOCK_UNSUPPORTED");
 return new Promise<JournalLease>((resolve,reject)=>{
  void navigator.locks.request("journy-v11:"+id,{ifAvailable:true},async lock=>{
   if(!lock){reject(Error("JOURNAL_IN_USE"));return}
   let closed=false,tail:Promise<unknown>=Promise.resolve(),release!:()=>void;
   const held=new Promise<void>(ok=>{release=ok});
   const enqueue=<T,>(fn:()=>Promise<T>):Promise<T>=>{if(closed)return Promise.reject(Error("JOURNAL_CLOSED"));const task=tail.then(fn);tail=task.catch(()=>{});return task};
   let ending:Promise<void>|undefined,key:CryptoKey|undefined,salt:Uint8Array|undefined,data:VaultData={};
   try{
    if(secret!==undefined||remember){if(secret!==undefined)checkSecret(secret);const raw=await readRawJournal(id);
     if(raw!==undefined&&!isEnvelope(raw)&&(!onlineAuthorized||typeof raw!=="object"||raw===null||"version" in raw||!Array.isArray((raw as Journal).records)||!Array.isArray((raw as Journal).pending)))throw Error("VAULT_LEGACY_LOCKED");
     if(raw===undefined&&!onlineAuthorized)throw Error("VAULT_NOT_FOUND");
     salt=isEnvelope(raw)?raw.salt:crypto.getRandomValues(new Uint8Array(16));
     if(remember){
      const remembered=await rememberedKey(id);
      if(isEnvelope(raw)){
       if(remembered){try{data=await unseal(id,remembered,raw);key=remembered}catch{if(!secret&&!recover)throw Error("VAULT_LEGACY_SECRET_REQUIRED")}}
       if(!key&&recover){await archiveLockedJournal(id,raw,remembered);salt=crypto.getRandomValues(new Uint8Array(16));key=await crypto.subtle.generateKey({name:"AES-GCM",length:256},false,["encrypt","decrypt"]);data={};await rememberKey(id,key);await put(id,await seal(id,key,salt,data))}
       if(!key){if(!secret)throw Error("VAULT_LEGACY_SECRET_REQUIRED");key=await derive(secret,salt);data=await unseal(id,key,raw);}
      }else{
       if(!onlineAuthorized)throw Error("VAULT_NOT_FOUND");
       key=secret?await derive(secret,salt):await crypto.subtle.generateKey({name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
       data={journal:raw as Journal|undefined};
      }
      // Never create ciphertext until the only key is durably stored.
      if(onlineAuthorized)await rememberKey(id,key);
     }else{
      key=await derive(secret!,salt);
      data=isEnvelope(raw)?await unseal(id,key,raw):{journal:raw as Journal|undefined};
     }
     // Atomic replacement of the prior cleartext format, only after online authorization.
     if(!isEnvelope(raw))await put(id,await seal(id,key,salt,data));
    }
   }catch(e){reject(e);return}
   const required=()=>{if(!key||!salt)throw Error("VAULT_LOCKED");return {key,salt}};
   const persist=async(next:VaultData)=>{const k=required();await put(id,await seal(id,k.key,k.salt,next));data=next};
   resolve({read:()=>enqueue(async()=>{required();return cloneData(data.journal)}),write:j=>enqueue(()=>persist({...data,journal:cloneData(j)})),authorize:p=>enqueue(async()=>{if(!onlineAuthorized||p.subject+":"+p.family!==id)throw Error("ACCESS_DENIED");await persist({...data,permit:p,permitInvalidated:false,lastSeen:Math.max(p.issuedAt,now())})}),preparePermissions:p=>enqueue(async()=>{if(!onlineAuthorized||p.subject+":"+p.family!==id)throw Error("ACCESS_DENIED");const changed=data.permit?!samePermission(data.permit,p):(p.permissionVersion??0)>0||p.role==="reader";if(changed){await persist({...data,permitInvalidated:true,journal:data.journal?quarantinePermissionEdits(data.journal):undefined})}}),invalidatePermit:()=>enqueue(async()=>{if(data.permit)await persist({...data,permitInvalidated:true})}),claimReminder:k=>enqueue(async()=>{required();if(!k||k.length>512)throw Error("INVALID_REMINDER");const stamp=Date.now(),reminders=Object.fromEntries(Object.entries(data.reminders??{}).filter(([,at])=>stamp-at<8*24*60*60*1000&&at<=stamp));if(Object.hasOwn(reminders,k))return false;reminders[k]=stamp;await persist({...data,reminders});return true}),releaseReminder:k=>enqueue(async()=>{required();const reminders={...data.reminders};if(!Object.hasOwn(reminders,k))return;delete reminders[k];await persist({...data,reminders})}),queueAcknowledgment:(k,at)=>enqueue(async()=>{required();if(!data.reminders||!Object.hasOwn(data.reminders,k)||k.length>512||!Number.isSafeInteger(at))throw Error("INVALID_REMINDER");const pending={...data.pendingAcknowledgments};if(!Object.hasOwn(pending,k)&&Object.keys(pending).length>=1000)throw Error("ACK_QUEUE_FULL");if(!Object.hasOwn(pending,k)){pending[k]=at;await persist({...data,pendingAcknowledgments:pending})}}),pendingAcknowledgments:()=>enqueue(async()=>{required();return {...data.pendingAcknowledgments}}),removeAcknowledgment:k=>enqueue(async()=>{required();const pending={...data.pendingAcknowledgments};if(Object.hasOwn(pending,k)){delete pending[k];await persist({...data,pendingAcknowledgments:pending})}}),offline:(clock=now())=>enqueue(async()=>{required();if(!permitValid(id,data,clock))throw Error("OFFLINE_PERMIT_EXPIRED");await persist({...data,lastSeen:Math.max(data.lastSeen??0,clock)});return {journal:cloneData(data.journal!),permit:cloneData(data.permit!)}}),close:(purge=false)=>{
    if(ending)return ending;
    closed=true;ending=(async()=>{try{await tail;if(purge){await deleteJournal(id);await forgetKey(id)}}finally{key=undefined;data={};release()}})();return ending;
   }});
   await held;
  }).catch(reject);
 });
}
export async function purgeRevokedJournals(subject:string,allowedFamilies:string[]){
 const allowed=new Set(allowedFamilies.map(id=>subject+":"+id));
 for(const key of await journalKeys(subject)){if(allowed.has(key))continue;try{const lease=await acquireJournal(key);await lease.close(true)}catch(e){if(!(e instanceof Error&&e.message==="JOURNAL_IN_USE"))throw e}}
}
