// Pure offline journal primitives. No network or provider dependency.
export type Kind="event"|"birthday"|"message"|"photo"|"member"|"pref";
export type RecordValue={kind:Kind;key:string;payload:string|null;revision:number};
export type Edit={kind:Kind;key:string;payload:string|null;base:number};
export type Journal={photoSources?:Record<string,string>;migration?:{operation:string;records:Edit[]};cursor:number;records:RecordValue[];pending:Edit[];conflicts:{local:Edit;remote:RecordValue;permissionChange?:boolean}[]};
const id=(r:{kind:Kind;key:string})=>r.kind+":"+r.key;
export function emptyJournal():Journal{return {cursor:0,records:[],pending:[],conflicts:[]}}
export function queueEdit(j:Journal,e:Omit<Edit,"base">):Journal{const k=id(e),prior=j.pending.find(x=>id(x)===k),record=j.records.find(x=>id(x)===k);return {...j,pending:[...j.pending.filter(x=>id(x)!==k),{...e,base:prior?.base??record?.revision??0}]}}
export function applyRemote(j:Journal,rows:RecordValue[]):Journal{const map=new Map(j.records.map(r=>[id(r),r])),pending=new Map(j.pending.map(r=>[id(r),r])),conflicts=[...j.conflicts];let cursor=j.cursor;for(const r of [...rows].sort((a,b)=>a.revision-b.revision)){const k=id(r),old=map.get(k);cursor=Math.max(cursor,r.revision);if(old&&old.revision>=r.revision)continue;const local=pending.get(k);if(local&&r.revision>local.base){if(local.payload===r.payload){pending.delete(k);}else{conflicts.push({local,remote:r});pending.delete(k)}}map.set(k,r);for(let i=0;i<conflicts.length;i++){const c=conflicts[i];if(c.permissionChange&&id(c.remote)===k)conflicts[i]={...c,remote:r}}cursor=Math.max(cursor,r.revision)}return {...j,cursor,records:[...map.values()],pending:[...pending.values()],conflicts}}
export function resolveConflict(j:Journal,index:number,keepLocal:boolean):Journal{const c=j.conflicts[index];if(!c)return j;const next={...j,conflicts:j.conflicts.filter((_,i)=>i!==index)};return keepLocal?queueEdit(next,c.local):next}
export function visible(j:Journal){const m=new Map(j.records.map(r=>[id(r),r.payload]));for(const p of j.pending)m.set(id(p),p.payload);return m}
export const SHARED_PREFS=["seniorName","messageInterval","photoInterval","albumEnabled","photos","messages","tomorrow","weather","weatherPlace","tomorrowHour","automatic","leadTimes","quietEnabled","quietStart","quietEnd","read","voice","visits"] as const;

// Confirm an acknowledged batch without advancing the pull cursor past unrelated edits.
export function acknowledge(j:Journal,sent:Edit[],revision:number):Journal{const map=new Map(j.records.map(r=>[id(r),r])),pending=new Map(j.pending.map(r=>[id(r),r]));sent.forEach((s,i)=>{const k=id(s),rev=revision-sent.length+i+1,old=map.get(k);if(!old||rev>old.revision)map.set(k,{kind:s.kind,key:s.key,payload:s.payload,revision:rev});const p=pending.get(k);if(p&&p.base===s.base){if(p.payload===s.payload)pending.delete(k);else pending.set(k,{...p,base:rev});}});return {...j,records:[...map.values()],pending:[...pending.values()]};}

// Park unsubmitted edits in the encrypted conflict journal, never auto-replay them after a role change.
export function quarantinePermissionEdits(j:Journal):Journal{
 if(!j.pending.length)return j;
 const conflicts=[...j.conflicts];
 for(const local of j.pending){
  const remote=j.records.find(r=>id(r)===id(local))??{kind:local.kind,key:local.key,revision:0,payload:null};
  if(remote.payload!==local.payload)conflicts.push({local,remote,permissionChange:true});
 }
 return {...j,pending:[],conflicts};
}
