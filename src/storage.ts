import type { JournyData } from './types';
import {validBirthday} from './birthdays';
import {validReminderLeads} from '../shared/sync-validation.ts';
const KEY='journy-beta-v091';
const DB='journy-beta-local';
let dbPromise:Promise<IDBDatabase>|undefined;
let queue:Promise<boolean>=Promise.resolve(true);
let storageError='';let writeRevision=0;
const LARGE='@journy-indexeddb';const MIRROR_LIMIT=1_000_000;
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
 const safeId=(v:unknown)=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(v);
 const date=(v:unknown)=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
 const time=(v:unknown)=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
 const text=(v:unknown)=>typeof v==='string';
 return (d.birthdays===undefined||(Array.isArray(d.birthdays)&&d.birthdays.length<=10000&&d.birthdays.every(validBirthday)&&new Set(d.birthdays.map(b=>b.id)).size===d.birthdays.length)) && Array.isArray(d.events)&&d.events.length<=10000&&d.events.every(e=>e&&safeId(e.id)&&text(e.title)&&date(e.date)&&time(e.time)&&['Famille','Santé','Loisirs','Autre'].includes(e.cat)&&text(e.author)&&(e.authorId===undefined||safeId(e.authorId))&&(e.location===undefined||(typeof e.location==='string'&&e.location.length<=160))&&(e.duration===undefined||Number.isFinite(e.duration))&&(e.allDay===undefined||typeof e.allDay==='boolean')&&(e.reminderLeads===undefined||validReminderLeads(e.reminderLeads)))&&new Set(d.events.map(e=>e.id)).size===d.events.length
 &&!!d.prefs&&typeof d.prefs==='object'&&!Array.isArray(d.prefs)&&(d.prefs.seniorName===undefined||(typeof d.prefs.seniorName==='string'&&d.prefs.seniorName.trim().length>0&&d.prefs.seniorName.length<=40))&&['1','1.15','1.3'].includes(d.prefs.scale)&&['light','dark','high'].includes(d.prefs.theme)&& (d.prefs.leadTimes===undefined||(Array.isArray(d.prefs.leadTimes)&&d.prefs.leadTimes.every(x=>[5,10,15,30,60,120,180,1440].includes(x)))) && (d.prefs.quietStart===undefined||time(d.prefs.quietStart)) && (d.prefs.quietEnd===undefined||time(d.prefs.quietEnd))
 &&Array.isArray(d.photos)&&d.photos.every(p=>typeof p==='string'||(p&&text(p.title)&&(p.names===undefined||text(p.names))&&(p.art===undefined||Number.isFinite(p.art))&&(p.src===undefined||typeof p.src==='string')))
 &&Array.isArray(d.members)&&d.members.every(m=>m&&text(m.name)&&text(m.role)&&(m.id===undefined||safeId(m.id)))
 &&(d.messages===undefined||(Array.isArray(d.messages)&&d.messages.every(m=>m&&safeId(m.id)&&text(m.text)&&text(m.author)&&(m.authorId===undefined||safeId(m.authorId))&&date(m.date))));
}
export function decodeSnapshot(raw:string):JournyData|null{try{const d:unknown=JSON.parse(raw);return valid(d)?d:null;}catch{return null;}}
export async function restoreSnapshot():Promise<JournyData|null>{
  let corrupt=false,localUnreadable=false,dbUnreadable=false;try{const raw=localStorage.getItem(KEY);if(raw?.startsWith(LARGE)){localUnreadable=true;}else if(raw!==null){const d=decodeSnapshot(raw);if(d)return d;corrupt=true;}}catch{localUnreadable=true;}
  try{const db=await openDB();const restored=await new Promise<JournyData|null>((resolve,reject)=>{
    const tx=db.transaction('snapshots','readonly');const req=tx.objectStore('snapshots').get('current');
    req.onsuccess=()=>{if(req.result!==undefined&&!valid(req.result))corrupt=true;resolve(valid(req.result)?req.result:null);};req.onerror=()=>reject(req.error);
  });if(restored)return restored;}catch{dbUnreadable=true;}if(corrupt||localUnreadable||dbUnreadable)throw Error('Données locales illisibles ou stockage inaccessible. Elles n’ont pas été écrasées.');return null;
}
export function persistSnapshot(data:JournyData):Promise<boolean>{
  const revision=++writeRevision;const serialized=JSON.stringify(data);let mirrored=false;
  if(serialized.length<=MIRROR_LIMIT){try{localStorage.setItem(KEY,serialized);mirrored=true;}catch{}}
  queue=queue.catch(()=>false).then(async()=>{
    try{const db=await openDB();await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction('snapshots','readwrite');tx.objectStore('snapshots').put(JSON.parse(serialized),'current');
      tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
    });
    if(!mirrored&&revision===writeRevision){try{localStorage.setItem(KEY,LARGE+':'+(globalThis.crypto?.randomUUID?.()||Date.now()));}catch{try{localStorage.removeItem(KEY);}catch{}}}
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
  try{const k='journy-beta-reminder:'+key;if(localStorage.getItem(k))return false;localStorage.setItem(k,'1');return true;}catch{return false;}
 }
}

export async function releaseReminder(key:string):Promise<void>{try{const db=await openDB();await new Promise<void>((resolve,reject)=>{const tx=db.transaction('snapshots','readwrite');tx.objectStore('snapshots').delete('reminder:'+key);tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);});}catch{}try{localStorage.removeItem('journy-beta-reminder:'+key)}catch{}}
