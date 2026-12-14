import {validPhone,validLastName} from './birthday-contact.ts';
import {MAX_EVENT_MINUTES} from './event-span.ts';
export const sharedPrefs=["seniorName","messageInterval","photoInterval","albumEnabled","photos","messages","tomorrow","weather","weatherPlace","tomorrowHour","automatic","leadTimes","reminderSound","quietEnabled","quietStart","quietEnd","read","voice","visits"] as const;
export type Kind="event"|"birthday"|"message"|"photo"|"member"|"pref";
const id=(s:unknown)=>typeof s==="string"&&/^[a-zA-Z0-9_-]{1,100}$/.test(s);
const str=(s:unknown,n:number)=>typeof s==="string"&&s.length<=n;
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
const date=(s:unknown)=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const time=(s:unknown)=>typeof s==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const one=(s:unknown,a:readonly unknown[])=>a.includes(s);
const optional=(s:unknown,test:(x:unknown)=>boolean)=>s===undefined||test(s);
const int=(x:unknown,a:number,b:number)=>typeof x==="number"&&Number.isInteger(x)&&x>=a&&x<=b;
export const validReminderLeads=(x:unknown):x is number[]=>Array.isArray(x)&&x.length>=1&&x.length<=12&&new Set(x).size===x.length&&x.every(n=>int(n,1,10080));
const exact=(x:Record<string,unknown>,keys:string[])=>Object.keys(x).every(k=>keys.includes(k));
export function validRecord(kind:Kind,key:string,payload:string|null):boolean{
 if(!id(key)||payload!==null&&payload.length>16000)return false;
 if(kind==="pref"&&!one(key,sharedPrefs))return false;
 if(payload===null)return kind!=="pref";
 let p:unknown;try{p=JSON.parse(payload)}catch{return false}
 if(kind==="pref"){switch(key){
 case "seniorName":return str(p,40)&&!!String(p).trim();
 case "messageInterval":return one(p,[15,30,60,120]);
 case "photoInterval":return one(p,[30,60,120,300]);
 case "tomorrowHour":return int(p,16,20);
 case "quietStart":case "quietEnd":return time(p);
 case "leadTimes":return Array.isArray(p)&&p.length>0&&p.length<=8&&p.every(x=>one(x,[5,10,15,30,60,120,180,1440]));
 case "reminderSound":return one(p,["voice","chime","bell","soft","voice-chime","voice-bell","voice-soft"]);
 case "weatherPlace":return p===null||obj(p)&&exact(p,["name","latitude","longitude"])&&str(p.name,160)&&typeof p.latitude==="number"&&Math.abs(p.latitude)<=90&&typeof p.longitude==="number"&&Math.abs(p.longitude)<=180;
 default:return typeof p==="boolean";
 }}
 if(!obj(p)||p.id!==key)return false;
 if(kind==="event")return exact(p,["id","title","date","time","cat","duration","allDay","author","authorId","visitor","location","reminder","reminderLeads"])&&str(p.title,100)&&!!String(p.title).trim()&&date(p.date)&&time(p.time)&&one(p.cat,["Famille","Santé","Loisirs","Autre"])&&str(p.author,100)&&optional(p.authorId,id)&&optional(p.duration,x=>int(x,1,MAX_EVENT_MINUTES))&&optional(p.allDay,x=>typeof x==='boolean')&&(!p.allDay||(p.time==='00:00'&&typeof p.duration==='number'&&p.duration%1440===0&&p.reminder===false))&&optional(p.visitor,x=>str(x,100))&&optional(p.location,x=>str(x,160))&&typeof p.reminder==="boolean"&&optional(p.reminderLeads,validReminderLeads);
 if(kind==="birthday")return exact(p,["id","name","date","lastName","phone"])&&str(p.name,100)&&!!String(p.name).trim()&&date(p.date)&&optional(p.lastName,validLastName)&&optional(p.phone,validPhone);
 if(kind==="message")return exact(p,["id","text","author","authorId","date"])&&str(p.text,140)&&!!String(p.text).trim()&&str(p.author,60)&&optional(p.authorId,id)&&date(p.date);
 if(kind==="member")return exact(p,["id","name","role"])&&str(p.name,100)&&!!String(p.name).trim()&&one(p.role,["Administrateur","Proche","Lecteur"]);
 if(kind==="photo")return exact(p,["id","title","names","art","hasImage"])&&str(p.title,100)&&str(p.names,100)&&optional(p.art,x=>int(x,0,10000))&&typeof p.hasImage==="boolean";
 return false;
}
