import {cloneData} from "./clone-data.ts";
import {acknowledge,applyRemote,beginContactViewRefresh,emptyJournal,queueEdit,resolveConflict,visible,visiblePhotoCrop,type Journal,type Edit} from "./sync-core.ts";
import {samePhotoCrop,type PhotoCrop} from "../shared/photo-crop.ts";
import {changedBirthdayContacts} from "../shared/birthday-contact.ts";
import {diffRecords,flatten,migrationPlan,normalizePhotoIds,project,type LocalRecord} from "./sync-records.ts";
import type {JournyData} from "./types.ts";
import type {Transport} from "./sync-transport.ts";
export const OFFLINE_GRACE_MS=15*60*1000;
export interface JournalDisk{read():Promise<Journal|undefined>;write(j:Journal):Promise<void>}
export type Status={state:"offline"|"syncing"|"ready"|"error"|"closed";pending:number;conflicts:number;error?:string}
export class SyncSession{
 private j:Journal=emptyJournal();private baseline:LocalRecord[]=[];private observed=new Map<string,string|null>();private observedCrop=new Map<string,PhotoCrop|null>();private device:JournyData["prefs"];private chain=Promise.resolve();private running=false;private rerun=false;private closed=false;private opened=false;private baselinePhotos:Record<string,string>={};private staged=0;private stageGeneration=0;private verifiedAt=-Infinity;
 constructor(private transport:Transport,private disk:JournalDisk,device:JournyData["prefs"],private onData:(d:JournyData)=>void,private onStatus:(s:Status)=>void,private online:()=>boolean=()=>navigator.onLine,private canWrite=true,private clock:()=>number=()=>Math.max(Date.now(),performance.timeOrigin+performance.now()),private familyName?:string,private mayResolve=true){this.device=cloneData(device);}
 private status(state:Status["state"],error?:string){this.onStatus({state,pending:this.j.pending.length,conflicts:this.j.conflicts.length,...(error?{error}:{})})}
 private serial<T>(fn:()=>Promise<T>):Promise<T>{const run=this.chain.then(fn);this.chain=run.then(()=>{},()=>{});return run}
 private async persist(next:Journal){this.assertOpen();const keep=new Set<string>();for(const r of [...next.records,...next.pending,...next.conflicts.flatMap(c=>[c.local,c.remote]),...(next.migration?.records??[])])if(r.kind==='photo'&&r.payload!==null&&JSON.parse(r.payload).hasImage)keep.add(r.key);next={...next,photoSources:Object.fromEntries(Object.entries(next.photoSources??{}).filter(([k])=>keep.has(k)))};await this.disk.write(cloneData(next));this.j=next}
 private publish(){if(this.closed||!this.opened||this.staged)return;const d=project(this.j,this.device,this.j.photoSources??{},this.familyName);const f=flatten(d);this.baseline=f.records;this.observed=visible(this.j);this.observedCrop=new Map(d.photos.filter(p=>p.id).map(p=>[p.id!,p.crop??null]));this.baselinePhotos=f.photos;this.onData(d)}
 private expired(){return this.clock()-this.verifiedAt>=OFFLINE_GRACE_MS}
 checkExpiry(){if(this.closed||!this.opened)return false;if(this.expired()){this.status("error","OFFLINE_LEASE_EXPIRED");return false}return true}
 private assertOpen(){if(this.closed)throw Error("SESSION_CLOSED")}
 async open(onPhase:(phase:string)=>void=()=>{}){onPhase('remote-check');this.assertOpen();if(!this.online())throw Error("Connexion nécessaire pour ouvrir un espace privé");await this.transport.changes(Number.MAX_SAFE_INTEGER);this.assertOpen();onPhase('journal-read');this.j=await this.disk.read()??emptyJournal();if(this.j.migration)throw Error("MIGRATION_PENDING");const refresh=this.transport.recordViewVersion===4&&this.j.recordViewVersion!==4;onPhase('contact-refresh');if(refresh)await this.persist(beginContactViewRefresh(this.j));const photoRefresh=this.transport.photoCropVersion===1&&(this.j.photoViewVersion!==1||this.j.records.some(r=>r.kind==='photo'&&r.payload!==null&&r.photoCrop===undefined));onPhase('photo-refresh');if(photoRefresh)await this.persist({...this.j,cursor:0});onPhase('remote-pull');await this.pull(refresh,photoRefresh,onPhase);onPhase('journal-save');if(refresh||photoRefresh)await this.persist({...this.j,...(refresh?{recordViewVersion:4}:{}),...(photoRefresh?{photoViewVersion:1}:{})});this.assertOpen();onPhase('publish');this.opened=true;this.publish();this.status("ready");void this.kick()}
 private async pull(refreshContacts=false,refreshPhotos=false,onPhase:(phase:string)=>void=()=>{}){let complete=false;for(let n=0;n<100;n++){this.assertOpen();const cursor=this.j.cursor;onPhase('remote-fetch');const rows=await this.transport.changes(cursor);this.assertOpen();this.verifiedAt=this.clock();if(!rows.length){complete=true;break;}await this.serial(async()=>{this.assertOpen();onPhase('remote-apply');let next=applyRemote(this.j,rows,refreshContacts);const sources={...next.photoSources};for(const r of rows){if(r.kind!=="photo")continue;if(r.payload===null){if(!next.pending.some(p=>p.kind==="photo"&&p.key===r.key&&p.payload!==null)&&!next.conflicts.some(c=>c.local.kind==="photo"&&c.local.key===r.key&&c.local.payload!==null))delete sources[r.key];continue;}if(JSON.parse(r.payload).hasImage&&!sources[r.key]){onPhase('photo-download');sources[r.key]=await this.transport.download(r.key);}}next={...next,photoSources:sources};this.assertOpen();onPhase('remote-save');await this.persist(next);this.publish();});if(this.j.cursor<=cursor)throw Error("SYNC_CURSOR_STALLED");if(rows.length<100){complete=true;break;}}if((refreshContacts||refreshPhotos)&&!complete)throw Error('RECORD_REFRESH_LIMIT');await this.serial(async()=>{this.assertOpen();const sources={...this.j.photoSources},shown=visible(this.j);let changed=false;for(const r of this.j.records){if(r.kind!=="photo"||!r.payload||!JSON.parse(r.payload).hasImage||sources[r.key])continue;const display=shown.get("photo:"+r.key);if(!display||!JSON.parse(display).hasImage)continue;onPhase('photo-download');sources[r.key]=await this.transport.download(r.key);changed=true;}if(changed){onPhase('remote-save');await this.persist({...this.j,photoSources:sources});this.publish()}});}
 async stage(data:JournyData):Promise<boolean>{
 if(this.closed||!this.opened||!this.canWrite)return false;
 if(this.expired()){this.status("error","OFFLINE_LEASE_EXPIRED");return false}
 const copy=cloneData(data),before=new Map(this.baseline.map(r=>[r.kind+":"+r.key,r.payload]));
 // Image bytes are immutable per photo ID; replacement creates a new ID and tombstones the previous one.
 for(let i=0;i<copy.photos.length;i++){const p=copy.photos[i];if(!p.id||(before.has("photo:"+p.id)&&(this.baselinePhotos[p.id]??undefined)!==p.src)){const id=crypto.randomUUID();p.id=id;data.photos[i].id=id;}}
 let next:ReturnType<typeof flatten>;try{next=flatten(copy)}catch{this.status("error","Données invalides");return false}
 const edits=diffRecords(this.baseline,next.records),generation=this.stageGeneration,observedBefore=new Map(this.observed),observedCropBefore=new Map(this.observedCrop);
 // The projected UI contains defaults that may never have existed on the server.
 // Compare changed records against their actual observed journal value, not that display default.
 for(const e of edits){this.observed.set(e.kind+":"+e.key,e.payload);if(e.kind==="photo"&&e.photoCrop!==undefined)this.observedCrop.set(e.key,e.photoCrop);}
 this.baseline=next.records;this.baselinePhotos=next.photos;this.staged++;
 let ok=false;
 try{await this.serial(async()=>{
  this.assertOpen();if(generation!==this.stageGeneration)throw Error("STAGE_INVALIDATED");
  let j=this.j;
  for(const e of edits){const key=e.kind+":"+e.key,old=observedBefore.get(key)??null,current=visible(j).get(key)??null,crop=visiblePhotoCrop(j,e.key),cropIntent=e.kind==='photo'&&e.photoCrop!==undefined;if(current===e.payload&&(!cropIntent||samePhotoCrop(crop,e.photoCrop)))continue;
   if(current!==old||cropIntent&&!samePhotoCrop(crop,observedCropBefore.get(e.key))){const remote=j.records.find(r=>r.kind===e.kind&&r.key===e.key);if(!remote)throw Error("LOCAL_STAGE_CONFLICT");j={...j,conflicts:[...j.conflicts,{local:{...e,base:remote.revision},remote}]};continue}
   j=queueEdit(j,e);
  }
  j={...j,photoSources:{...j.photoSources,...next.photos}};
  try{await this.persist(j)}catch(e){this.stageGeneration++;throw e}
  this.device=cloneData(copy.prefs);
 });ok=true}catch{if(generation===this.stageGeneration)this.stageGeneration++;}finally{this.staged--;this.publish()}
 if(!ok){this.status("error","Écriture locale impossible — modification non enregistrée");return false}
 this.status(this.online()?"syncing":"offline");void this.kick();return true;
 }
 async kick(){if(!this.checkExpiry())return;if(!this.online()){this.status("offline");return;}if(this.running){this.rerun=true;return;}this.running=true;try{this.status("syncing");await this.pull();for(let n=0;n<100&&!this.closed&&this.canWrite;n++){const edits=await this.serial(async()=>cloneData(this.j.pending.slice(0,20)));if(!edits.length)break;
 for(const e of edits)if(e.kind==="photo"&&e.payload!==null&&JSON.parse(e.payload).hasImage&&!this.j.records.some(r=>r.kind==="photo"&&r.key===e.key&&r.payload!==null&&JSON.parse(r.payload).hasImage)){const src=this.j.photoSources?.[e.key];if(!src)throw Error("PHOTO_SOURCE_MISSING");await this.transport.upload(e.key,src);}
 this.assertOpen();const result=await this.transport.commit(crypto.randomUUID(),edits);this.assertOpen();if(!result.ok){await this.pull();break;}
 await this.serial(async()=>{this.assertOpen();await this.persist(acknowledge(this.j,edits,result.revision));this.publish();});await this.pull();}
 if(!this.closed)this.status(this.j.pending.length?"syncing":"ready");}catch(e){if(!this.closed)this.status(this.expired()?"error":this.online()?"error":"offline",this.expired()?"OFFLINE_LEASE_EXPIRED":e instanceof Error?e.message:"Synchronisation interrompue");}finally{this.running=false;if(this.rerun&&!this.closed){this.rerun=false;void this.kick()}}}
 async initialize(data:JournyData){this.assertOpen();if(!this.canWrite||!this.online())throw Error("Connexion et droits nécessaires");await this.transport.changes(Number.MAX_SAFE_INTEGER);this.assertOpen();this.j=await this.disk.read()??emptyJournal();if(!this.j.migration){const plan=migrationPlan(data);const records=plan.records.map(r=>{const fields=r.kind==="birthday"?changedBirthdayContacts(null,r.payload):[];return {...r,base:0,...(fields.length?{contactFields:fields}:{})}});await this.persist({...this.j,migration:{operation:crypto.randomUUID(),records},photoSources:{...plan.photos}});}const m=this.j.migration!;for(const e of m.records)if(e.kind==="photo"&&e.payload!==null&&JSON.parse(e.payload).hasImage){const src=this.j.photoSources?.[e.key];if(!src)throw Error("PHOTO_SOURCE_MISSING");await this.transport.upload(e.key,src);}const result=await this.transport.commit(m.operation,m.records,true);if(!result.ok)throw Error("Migration refusée : espace déjà modifié");await this.persist({...acknowledge(this.j,m.records,result.revision),migration:undefined});}
 async resolve(index:number,keepLocal:boolean){if(!this.canWrite||!this.mayResolve)throw Error("READ_ONLY");this.assertOpen();if(!this.opened||this.expired())throw Error("SESSION_EXPIRED");await this.serial(async()=>{this.assertOpen();await this.persist(resolveConflict(this.j,index,keepLocal));this.publish()});void this.kick()}
 canSwitchFamily(){return this.opened&&!this.closed&&this.staged===0&&this.j.pending.length===0&&!this.j.migration}
 conflicts(){return cloneData(this.j.conflicts)}
 close(){this.closed=true;this.opened=false;this.status("closed")}
}
