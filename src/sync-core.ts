// Pure offline journal primitives. No network or provider dependency.
import {samePhotoCrop,type PhotoCrop} from "../shared/photo-crop.ts";
import type {BirthdayContactField} from "../shared/birthday-contact.ts";
export type Kind="event"|"birthday"|"message"|"photo"|"member"|"pref";
export type RecordValue={kind:Kind;key:string;payload:string|null;revision:number;photoCrop?:PhotoCrop|null};
export type Edit={kind:Kind;key:string;payload:string|null;base:number;photoCrop?:PhotoCrop|null;contactFields?:BirthdayContactField[]};
export type Journal={recordViewVersion?:number;photoViewVersion?:number;photoSources?:Record<string,string>;migration?:{operation:string;records:Edit[]};cursor:number;records:RecordValue[];pending:Edit[];conflicts:{local:Edit;remote:RecordValue;permissionChange?:boolean;contactViewChange?:boolean}[]};
const id=(r:{kind:Kind;key:string})=>r.kind+":"+r.key;
export function emptyJournal():Journal{return {cursor:0,records:[],pending:[],conflicts:[]}}
export function queueEdit(j:Journal,e:Omit<Edit,"base">):Journal{const k=id(e),prior=j.pending.find(x=>id(x)===k),record=j.records.find(x=>id(x)===k);return {...j,pending:[...j.pending.filter(x=>id(x)!==k),{...e,...(e.kind==='photo'&&e.payload!==null&&e.photoCrop===undefined&&prior?.photoCrop!==undefined?{photoCrop:prior.photoCrop}:{}),...(e.kind==="birthday"&&e.payload!==null&&(prior?.contactFields||e.contactFields)?{contactFields:[...new Set([...(prior?.contactFields??[]),...(e.contactFields??[])])]}:{}),base:prior?.base??record?.revision??0}]}}
export function visiblePhotoCrop(j:Journal,key:string){const pending=j.pending.find(r=>r.kind==='photo'&&r.key===key);if(pending?.payload===null)return null;if(pending?.photoCrop!==undefined)return pending.photoCrop;return j.records.find(r=>r.kind==='photo'&&r.key===key)?.photoCrop??null}
function matchesEdit(e:Edit,r:RecordValue){return e.payload===r.payload&&(e.photoCrop===undefined||samePhotoCrop(e.photoCrop,r.photoCrop))}
export function applyRemote(j:Journal,rows:RecordValue[],refreshContacts=false):Journal{const map=new Map(j.records.map(r=>[id(r),r])),pending=new Map(j.pending.map(r=>[id(r),r])),conflicts=[...j.conflicts];let cursor=j.cursor;for(const r of [...rows].sort((a,b)=>a.revision-b.revision)){const k=id(r),old=map.get(k);cursor=Math.max(cursor,r.revision);if(old&&(old.revision>r.revision||old.revision===r.revision&&!((r.kind==='birthday'&&(refreshContacts||old.payload!==r.payload))||(r.kind==='photo'&&r.photoCrop!==undefined&&(old.photoCrop===undefined||!samePhotoCrop(old.photoCrop,r.photoCrop))))))continue;const local=pending.get(k);if(local&&r.revision>local.base){if(matchesEdit(local,r)){pending.delete(k);}else{conflicts.push({local,remote:r});pending.delete(k)}}map.set(k,r);for(let i=0;i<conflicts.length;i++){const c=conflicts[i];if((c.permissionChange||c.contactViewChange)&&id(c.remote)===k)conflicts[i]={...c,remote:r}}cursor=Math.max(cursor,r.revision)}return {...j,cursor,records:[...map.values()],pending:[...pending.values()],conflicts}}
export function resolveConflict(j:Journal,index:number,keepLocal:boolean):Journal{const c=j.conflicts[index];if(!c)return j;const next={...j,conflicts:j.conflicts.filter((_,i)=>i!==index)};if(!keepLocal)return next;if(c.contactViewChange){const {contactFields,...local}=c.local;return queueEdit(next,{...local,payload:retainContactFieldsOnReplay(local.payload,c.remote.payload)})}return queueEdit(next,c.local)}
export function visible(j:Journal){const m=new Map(j.records.map(r=>[id(r),r.payload]));for(const p of j.pending)m.set(id(p),p.payload);return m}
export const SHARED_PREFS=["seniorName","messageInterval","photoInterval","albumEnabled","photos","messages","tomorrow","weather","weatherPlace","tomorrowHour","automatic","leadTimes","quietEnabled","quietStart","quietEnd","read","voice","visits"] as const;

// Confirm an acknowledged batch without advancing the pull cursor past unrelated edits.
export function acknowledge(j:Journal,sent:Edit[],revision:number):Journal{const map=new Map(j.records.map(r=>[id(r),r])),pending=new Map(j.pending.map(r=>[id(r),r]));sent.forEach((s,i)=>{const k=id(s),rev=revision-sent.length+i+1,old=map.get(k);if(!old||rev>old.revision)map.set(k,{kind:s.kind,key:s.key,payload:s.payload,revision:rev,...(s.kind==='photo'&&s.payload!==null&&(s.photoCrop!==undefined||old?.photoCrop!==undefined)?{photoCrop:s.photoCrop!==undefined?s.photoCrop:old?.photoCrop}: {})});const p=pending.get(k);if(p&&p.base===s.base){if(p.payload===s.payload&&(p.photoCrop===undefined)===(s.photoCrop===undefined)&&samePhotoCrop(p.photoCrop,s.photoCrop))pending.delete(k);else pending.set(k,{...p,base:rev});}});return {...j,records:[...map.values()],pending:[...pending.values()]};}

// Park unsubmitted edits in the encrypted conflict journal, never auto-replay them after a role change.
export function quarantinePermissionEdits(j:Journal):Journal{
 if(!j.pending.length)return j;
 const conflicts=[...j.conflicts];
 for(const local of j.pending){
  const remote=j.records.find(r=>id(r)===id(local))??{kind:local.kind,key:local.key,revision:0,payload:null};
  if(!matchesEdit(local,remote))conflicts.push({local,remote,permissionChange:true});
 }
 return {...j,pending:[],conflicts};
}

// On an upgrade from a projected legacy view, retain every local birthday edit for review.
// A full rescan is needed even for records at exactly the same server revision.
export function beginContactViewRefresh(j:Journal):Journal{
 const conflicts=j.conflicts.map(c=>c.local.kind==='birthday'?{...c,contactViewChange:true}:c);
 for(const local of j.pending.filter(e=>e.kind==='birthday')){
  const remote=j.records.find(r=>id(r)===id(local))??{kind:local.kind,key:local.key,revision:0,payload:null};
  conflicts.push({local,remote,contactViewChange:true});
 }
 return {...j,cursor:0,pending:j.pending.filter(e=>e.kind!=='birthday'),conflicts};
}
function retainContactFieldsOnReplay(local:string|null,remote:string|null):string|null{
 if(local===null||remote===null)return local;
 const p=JSON.parse(local),r=JSON.parse(remote);
 // The old record may be missing unknown fields or may contain obsolete values.
 // A replay of its basic birthday information must not change current contact values.
 const {lastName,phone,...base}=p;
 return JSON.stringify({...base,...(r.lastName!==undefined?{lastName:r.lastName}:{}),...(r.phone!==undefined?{phone:r.phone}:{})});
}
