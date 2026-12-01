import type {Journal} from "./sync-core";
// Independent cache: never deletes or replaces the RC3.4 family database.
const DB="journy-v11-sync";
function open(){return new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore("journals");r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error("Stockage bloqué"));});}
export async function readJournal(family:string):Promise<Journal|undefined>{const db=await open();try{return await new Promise((ok,fail)=>{const r=db.transaction("journals").objectStore("journals").get(family);r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)})}finally{db.close()}}
export async function saveJournal(family:string,journal:Journal){const db=await open();try{await new Promise<void>((ok,fail)=>{const t=db.transaction("journals","readwrite");t.objectStore("journals").put(journal,family);t.oncomplete=()=>ok();t.onerror=()=>fail(t.error);t.onabort=()=>fail(t.error)})}finally{db.close()}}

export async function deleteJournal(key:string){const db=await open();try{await new Promise<void>((ok,fail)=>{const t=db.transaction("journals","readwrite");t.objectStore("journals").delete(key);t.oncomplete=()=>ok();t.onerror=()=>fail(t.error);t.onabort=()=>fail(t.error)})}finally{db.close()}}
export async function journalKeys(subject:string):Promise<string[]>{const db=await open();try{return await new Promise((ok,fail)=>{const r=db.transaction("journals").objectStore("journals").getAllKeys();r.onsuccess=()=>ok(r.result.filter((k):k is string=>typeof k==="string"&&k.startsWith(subject+":")));r.onerror=()=>fail(r.error)})}finally{db.close()}}
export type JournalLease={read:()=>Promise<Journal|undefined>;write:(j:Journal)=>Promise<void>;close:(purge?:boolean)=>Promise<void>};
// An exclusive Web Lock is shared across tabs of this origin. Unsupported
// browsers fail closed, rather than silently permitting two writers.
export async function acquireJournal(key:string):Promise<JournalLease>{
 if(!navigator.locks)throw Error("JOURNAL_LOCK_UNSUPPORTED");
 return new Promise<JournalLease>((resolve,reject)=>{
  void navigator.locks.request("journy-v11:"+key,{ifAvailable:true},async lock=>{
   if(!lock){reject(Error("JOURNAL_IN_USE"));return}
   let closed=false,tail:Promise<unknown>=Promise.resolve(),release!:()=>void;
   const held=new Promise<void>(ok=>{release=ok});
   const enqueue=<T,>(fn:()=>Promise<T>):Promise<T>=>{if(closed)return Promise.reject(Error("JOURNAL_CLOSED"));const task=tail.then(fn);tail=task.catch(()=>{});return task};
   let ending:Promise<void>|undefined;
   resolve({read:()=>enqueue(()=>readJournal(key)),write:j=>enqueue(()=>saveJournal(key,j)),close:(purge=false)=>{
    if(ending)return ending;
    closed=true;ending=(async()=>{try{await tail;if(purge)await deleteJournal(key)}finally{release()}})();return ending;
   }});
   await held;
  }).catch(reject);
 });
}
export async function purgeRevokedJournals(subject:string,allowedFamilies:string[]){
 const allowed=new Set(allowedFamilies.map(id=>subject+":"+id));
 for(const key of await journalKeys(subject)){if(allowed.has(key))continue;try{const lease=await acquireJournal(key);await lease.close(true)}catch(e){if(!(e instanceof Error&&e.message==="JOURNAL_IN_USE"))throw e}}
}
