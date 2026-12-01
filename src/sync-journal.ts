import type {Journal} from "./sync-core";
// Independent cache: never deletes or replaces the RC3.4 family database.
const DB="journy-v11-sync";
function open(){return new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore("journals");r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error("Stockage bloqué"));});}
export async function readJournal(family:string):Promise<Journal|undefined>{const db=await open();try{return await new Promise((ok,fail)=>{const r=db.transaction("journals").objectStore("journals").get(family);r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)})}finally{db.close()}}
export async function saveJournal(family:string,journal:Journal){const db=await open();try{await new Promise<void>((ok,fail)=>{const t=db.transaction("journals","readwrite");t.objectStore("journals").put(journal,family);t.oncomplete=()=>ok();t.onerror=()=>fail(t.error);t.onabort=()=>fail(t.error)})}finally{db.close()}}
