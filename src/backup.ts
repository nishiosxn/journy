import {validPhotoCrop} from "../shared/photo-crop.ts";
import {MAX_EVENT_MINUTES,validDuration} from '../shared/event-span.ts';
import type { JournyData } from './types';
import {validBirthday} from './birthdays.ts';
import {validPlace} from './weather.ts';
import {validReminderLeads} from '../shared/sync-validation.ts';
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const str=(x:unknown,max:number):x is string=>typeof x==='string'&&x.length<=max;
const id=(x:unknown)=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x);
const date=(x:unknown)=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const time=(x:unknown)=>typeof x==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x);
const choice=(x:unknown,a:unknown[])=>a.includes(x);
const ints=(x:unknown,min:number,max:number)=>typeof x==='number'&&Number.isInteger(x)&&x>=min&&x<=max;
const unique=(items:Record<string,unknown>[])=>new Set(items.map(x=>x.id)).size===items.length;
export const BACKUP_LIMIT=120_000_000;
export function exportBackup(data:JournyData){return JSON.stringify({format:'journy-local',schema:1,exportedAt:new Date().toISOString(),data},null,2);}
export function readBackup(raw:string):JournyData{
 if(raw.length>BACKUP_LIMIT)throw Error('Fichier trop volumineux.');
 const root:unknown=JSON.parse(raw);if(!obj(root)||root.format!=='journy-local'||root.schema!==1||!obj(root.data))throw Error('Format de sauvegarde Journy non reconnu.');
 const d=root.data;
 if(d.birthdays!==undefined&&(!Array.isArray(d.birthdays)||d.birthdays.length>10000||!d.birthdays.every(validBirthday)||new Set(d.birthdays.map(b=>b.id)).size!==d.birthdays.length))throw Error('Anniversaires invalides.');
 const arrays=['events','messages','photos','members'] as const;
 for(const k of arrays)if(!Array.isArray(d[k])||(d[k] as unknown[]).length>10000||!(d[k] as unknown[]).every(obj))throw Error('Données invalides : '+k);
 const events=d.events as Record<string,unknown>[],messages=d.messages as Record<string,unknown>[],photos=d.photos as Record<string,unknown>[],members=d.members as Record<string,unknown>[];
 if(!unique(events)||!events.every(e=>id(e.id)&&str(e.title,100)&&String(e.title).trim()&&date(e.date)&&time(e.time)&&choice(e.cat,['Famille','Santé','Loisirs','Autre'])&&str(e.author,100)&&(e.authorId===undefined||id(e.authorId))&&typeof e.reminder==='boolean'&&(e.reminderLeads===undefined||validReminderLeads(e.reminderLeads))&&(e.duration===undefined||ints(e.duration,1,MAX_EVENT_MINUTES))&&(e.allDay===undefined||typeof e.allDay==='boolean')&&(!e.allDay||(e.time==='00:00'&&validDuration(e.duration)&&e.duration%1440===0&&e.duration>=1440&&e.reminder===false))&&(e.visitor===undefined||str(e.visitor,100))&&(e.location===undefined||str(e.location,160))))throw Error('Rendez-vous invalides.');
 if(!unique(messages)||!messages.every(m=>id(m.id)&&str(m.text,140)&&str(m.author,60)&&(m.authorId===undefined||id(m.authorId))&&date(m.date)))throw Error('Messages invalides.');
 if(!photos.every(p=>(p.id===undefined||id(p.id))&&str(p.title,100)&&str(p.names,100)&&(p.art===undefined||ints(p.art,0,10000))&&(p.crop===undefined||validPhotoCrop(p.crop))&&(p.src===undefined||(str(p.src,8_000_000)&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p.src)))))throw Error('Souvenirs invalides.');
 if(!members.every(m=>str(m.name,100)&&(m.id===undefined||id(m.id))&&choice(m.role,['Administrateur','Proche','Lecteur'])))throw Error('Membres invalides.');
 if(!obj(d.prefs))throw Error('Réglages invalides.');const p=d.prefs;
 if((p.seniorName!==undefined&&(!str(p.seniorName,40)||!String(p.seniorName).trim()))||!choice(p.scale,['1','1.15','1.3'])||!choice(p.theme,['light','dark','high'])||!choice(p.palette,['forest','sun','ocean'])||!ints(p.tomorrowHour,16,20)||!ints(p.volume,0,100)||!time(p.quietStart)||!time(p.quietEnd)||!Array.isArray(p.leadTimes)||!p.leadTimes.length||!p.leadTimes.every(x=>choice(x,[5,10,15,30,60,120,180,1440]))||!['photos','voice','messages','visits','tomorrow','weather','read','automatic','quietEnabled','wallMode'].every(k=>typeof p[k]==='boolean')||(p.weatherPlace!==null&&!validPlace(p.weatherPlace)))throw Error('Réglages invalides.');
 const place=p.weatherPlace===null?null:validPlace(p.weatherPlace)?{name:p.weatherPlace.name,latitude:p.weatherPlace.latitude,longitude:p.weatherPlace.longitude}:null;
 const cleaned={...(Array.isArray(d.birthdays)?{birthdays:d.birthdays.map(({id,name,date,lastName,phone})=>({id,name,date,...(lastName!==undefined?{lastName}:{}),...(phone!==undefined?{phone}:{})}))}:{}),events:events.map(({id,title,date,time,cat,author,authorId,reminder,reminderLeads,duration,allDay,visitor,location})=>({id,title,date,time,cat,author,authorId,reminder,reminderLeads,duration,...(allDay!==undefined?{allDay}:{}),visitor,location})),messages:messages.map(({id,text,author,authorId,date})=>({id,text,author,authorId,date})),photos:photos.map(({id,title,names,art,src,crop})=>({id,title,names,art,src,...(crop!==undefined?{crop}:{})})),members:members.map(({id,name,role})=>({id,name,role})),prefs:{messageInterval:choice(p.messageInterval,[15,30,60,120])?p.messageInterval:30,photoInterval:choice(p.photoInterval,[30,60,120,300])?p.photoInterval:60,voiceURI:str(p.voiceURI,500)?p.voiceURI:'',voiceRate:choice(p.voiceRate,[.8,.9,1])?p.voiceRate:.9,albumEnabled:typeof p.albumEnabled==='boolean'?p.albumEnabled:true,seniorName:p.seniorName??'Madeleine',scale:p.scale,largeDefaultApplied:true,tabletLayoutApplied:p.tabletLayoutApplied===true,theme:p.theme,palette:p.palette,tomorrowHour:p.tomorrowHour,volume:p.volume,quietStart:p.quietStart,quietEnd:p.quietEnd,leadTimes:p.leadTimes,reminderSound:choice(p.reminderSound,['voice','chime','bell','soft','voice-chime','voice-bell','voice-soft'])?p.reminderSound:'voice',photos:p.photos,voice:p.voice,messages:p.messages,visits:false,tomorrow:p.tomorrow,weather:p.weather,read:p.read,automatic:p.automatic,quietEnabled:p.quietEnabled,wallMode:false,weatherPlace:place}};
 return cleaned as JournyData;
}
