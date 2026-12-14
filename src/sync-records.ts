import type {JournyData,Memory} from "./types.ts";
import {changedBirthdayContacts} from "../shared/birthday-contact.ts";
import {isSeniorBirthday} from "../shared/senior-profile.ts";
import {sharedPrefs,validRecord,type Kind} from "../shared/sync-validation.ts";
import type {Edit,Journal} from "./sync-core.ts";
import {visible} from "./sync-core.ts";
export type LocalRecord=Omit<Edit,"base">;
export function normalizePhotoIds(d:JournyData):JournyData{const copy=structuredClone(d);const used=new Set<string>();copy.photos=copy.photos.map((p:Memory)=>{let id=p.id;if(!id||used.has(id))id=crypto.randomUUID();used.add(id);return {...p,id}});return copy}
export function flatten(d:JournyData){const result:LocalRecord[]=[];const photos:Record<string,string>={};
 const add=(kind:Kind,key:string,payload:unknown)=>{const s=JSON.stringify(payload);if(!validRecord(kind,key,s))throw Error("Données invalides : "+kind);result.push({kind,key,payload:s})};
 for(const item of d.events)add("event",item.id,item);
 for(const item of d.birthdays??[])add("birthday",item.id,item);
 for(const item of d.messages)add("message",item.id,item);
 for(const item of d.members){if(!item.id)throw Error("Identifiant membre manquant");add("member",item.id,item);}
 for(const item of d.photos){const {src,id,...rest}=item;if(!id)throw Error("Identifiant photo manquant");add("photo",id,{...rest,id,hasImage:!!src});if(src)photos[id]=src;}
 for(const key of sharedPrefs){const val=d.prefs[key];if(val!==undefined)add("pref",key,val);}
 return {records:result,photos};
}
export function diffRecords(before:LocalRecord[],after:LocalRecord[]):LocalRecord[]{const old=new Map(before.map(r=>[r.kind+":"+r.key,r])),next=new Map(after.map(r=>[r.kind+":"+r.key,r]));const edits:LocalRecord[]=[];for(const [k,r] of next)if(old.get(k)?.payload!==r.payload){const fields=r.kind==="birthday"?changedBirthdayContacts(old.get(k)?.payload??null,r.payload):[];edits.push(fields.length?{...r,contactFields:fields}:r);}for(const [k,r] of old)if(!next.has(k)&&r.kind!=="pref")edits.push({...r,payload:null});return edits}
export function seniorFromFamilyName(label?:string):string|undefined{const match=label?.trim().match(/^famille\s+(?:de\s+|d[’\u0027])(.+)$/iu);const name=match?.[1].trim().normalize("NFC");return name&&name.length<=40?name:undefined}
export function project(j:Journal,device:JournyData["prefs"],photos:Record<string,string>,familyName?:string):JournyData{const d:JournyData={events:[],birthdays:[],messages:[],members:[],photos:[],prefs:{...structuredClone(device),seniorName:"Senior",seniorNameFromFamily:false,weatherPlace:null,reminderSound:undefined}};for(const [k,payload] of visible(j)){if(payload===null)continue;const i=k.indexOf(":"),kind=k.slice(0,i) as Kind,key=k.slice(i+1);if(!validRecord(kind,key,payload))throw Error("Données distantes invalides");const p=JSON.parse(payload);switch(kind){case "event":d.events.push(p);break;case "birthday":d.birthdays!.push(p);break;case "message":d.messages.push(p);break;case "member":d.members.push(p);break;case "photo":{const {hasImage,...meta}=p;d.photos.push({...meta,...(hasImage&&photos[key]?{src:photos[key]}:{})});break;}case "pref":Object.assign(d.prefs,{[key]:p});break;}}const senior=d.birthdays!.find(b=>isSeniorBirthday(b.id))?.name||seniorFromFamilyName(familyName);if(senior){d.prefs.seniorName=senior;d.prefs.seniorNameFromFamily=true}return d}
export function migrationPlan(d:JournyData){const normalized=normalizePhotoIds(d);const memberIds=new Set<string>();for(const m of normalized.members){if(m.id){if(memberIds.has(m.id))throw Error("Identifiants de proches en double : migration refusée.");memberIds.add(m.id);}}for(const m of normalized.members){if(!m.id){let id=crypto.randomUUID();while(memberIds.has(id))id=crypto.randomUUID();m.id=id;memberIds.add(id);}}const {records,photos}=flatten(normalized);if(records.length>300||records.reduce((n,r)=>n+(r.payload?.length??0),0)>500000)throw Error("Migration initiale trop grande : aucun envoi effectué.");return {normalized,records,photos,counts:{events:d.events.length,birthdays:d.birthdays?.length??0,messages:d.messages.length,members:d.members.length,photos:d.photos.length}};}
