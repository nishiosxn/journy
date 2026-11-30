import type { JournyData } from './types';
const KEY='journy-v04';
const DB='journy-local';
let dbPromise:Promise<IDBDatabase>|undefined;
let queue:Promise<boolean>=Promise.resolve(true);
let storageError='';
function openDB():Promise<IDBDatabase>{
  if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
    if(!('indexedDB' in window)){reject(new Error('IndexedDB indisponible'));return;}
    const r=indexedDB.open(DB,1);
    r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('snapshots'))r.result.createObjectStore('snapshots');};
    r.onsuccess=()=>{r.result.onversionchange=()=>{r.result.close();dbPromise=undefined;};resolve(r.result);};
    r.onerror=()=>reject(r.error);r.onblocked=()=>reject(new Error('Stockage bloqué'));
  }).catch((e)=>{dbPromise=undefined;throw e;}) as Promise<IDBDatabase>;
  return dbPromise;
}
function valid(value:unknown):value is JournyData {
  if(!value||typeof value!=='object')return false;
  const d=value as JournyData;
  return Array.isArray(d.events)&&!!d.prefs&&Array.isArray(d.photos)&&Array.isArray(d.members);
}
export async function restoreSnapshot():Promise<JournyData|null>{
  try{const raw=localStorage.getItem(KEY);if(raw){const d:unknown=JSON.parse(raw);if(valid(d))return d;}}catch{}
  try{const db=await openDB();return await new Promise((resolve,reject)=>{
    const tx=db.transaction('snapshots','readonly');const req=tx.objectStore('snapshots').get('current');
    req.onsuccess=()=>resolve(valid(req.result)?req.result:null);req.onerror=()=>reject(req.error);
  });}catch{return null;}
}
export function persistSnapshot(data:JournyData):Promise<boolean>{
  const serialized=JSON.stringify(data);let mirrored=false;
  try{localStorage.setItem(KEY,serialized);mirrored=true;}catch{}
  queue=queue.catch(()=>false).then(async()=>{
    try{const db=await openDB();await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction('snapshots','readwrite');tx.objectStore('snapshots').put(JSON.parse(serialized),'current');
      tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
    });
    if(!mirrored){try{localStorage.removeItem(KEY);}catch{}}
    storageError='';return true;
    }catch{storageError=mirrored?'IndexedDB indisponible : sauvegarde locale de secours.':'Stockage local indisponible : modifications non sauvegardées.';return mirrored;}
  });
  return queue;
}
export function flushStorage(){return queue;}
export function getStorageError(){return storageError;}

export async function claimReminder(key:string):Promise<boolean>{
 try{const db=await openDB();return await new Promise<boolean>((resolve,reject)=>{
  const tx=db.transaction('snapshots','readwrite'),store=tx.objectStore('snapshots'),k='reminder:'+key;let claimed=false;const r=store.get(k);r.onsuccess=()=>{if(r.result===undefined){store.put(Date.now(),k);claimed=true;}};
  tx.oncomplete=()=>resolve(claimed);tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);
 });}catch{
  try{const k='journy-reminder:'+key;if(localStorage.getItem(k))return false;localStorage.setItem(k,'1');return true;}catch{return false;}
 }
}
