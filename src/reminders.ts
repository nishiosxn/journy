import type { CalendarEvent, Preferences } from './types';
import {validReminderLeads} from '../shared/sync-validation.ts';
export type DueReminder={birthday?:boolean;event:CalendarEvent;lead:number;key:string;due:number};
export const defaultReminders={automatic:true,leadTimes:[60,15],quietEnabled:true,quietStart:'22:00',quietEnd:'07:00',volume:80};
export const leadOptions=[5,10,15,30,60,120,180,1440];
export const reminderLeads=(event:CalendarEvent,p:Preferences)=>event.reminderLeads&&validReminderLeads(event.reminderLeads)?event.reminderLeads:[...new Set(p.leadTimes||defaultReminders.leadTimes)].filter(x=>leadOptions.includes(x));
export function leadLabel(n:number){const h=Math.floor(n/60),m=n%60;return h?(h+' h'+(m?' '+m+' min':'')):m+' min'}
export function quietAt(date:Date,p:Preferences){if(!p.quietEnabled)return false;const m=date.getHours()*60+date.getMinutes();const toMinutes=(s:string)=>{const [h,min]=s.split(':').map(Number);return h*60+min;};const start=toMinutes(p.quietStart),end=toMinutes(p.quietEnd);return start===end?true:start<end?m>=start&&m<end:m>=start||m<end;}
// Civil time in the tablet's configured timezone. Reject nonexistent spring-forward
// times; during the autumn overlap the earlier occurrence is selected by Date.
export function appointmentTime(date:string,time:string):number|null{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return null;
 const d=new Date(date+'T'+time);
 if(!Number.isFinite(d.getTime())||localDate(d)!==date||String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')!==time)return null;
 return d.getTime();
}
export function dueReminders(events:CalendarEvent[],p:Preferences,now:Date):DueReminder[]{
 if(!p.automatic)return [];
 const out:DueReminder[]=[];
 const nowMs=now.getTime(),today=localDate(now);
 for(const event of events){if(event.allDay||!event.reminder||event.date<today)continue;const at=appointmentTime(event.date,event.time);if(at===null||at<=nowMs)continue;
 // Recover only the most recent elapsed lead, not a backlog of alerts. The existing durable claim prevents repeats.
 const lead=reminderLeads(event,p).filter(n=>at-n*60000<=nowMs).sort((a,b)=>a-b)[0];if(lead!==undefined)out.push({event,lead,due:at-lead*60000,key:JSON.stringify([event.id,event.date,event.time,lead])});
 }
 return out.sort((a,b)=>(a.due+a.lead*60000)-(b.due+b.lead*60000)||a.event.id.localeCompare(b.event.id));
}
export function localDate(d:Date){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
export function parseSpoken(input:string,now:Date):{title:string;date?:string;time?:string}{
 let title=input.trim();const day=/\b(aujourd['’]hui|demain|après[- ]demain)\b/i.exec(title);
 let date:string|undefined,time:string|undefined;
 if(day){const d=new Date(now);const s=day[1].toLowerCase();d.setDate(d.getDate()+(s.startsWith('après')?2:s==='demain'?1:0));date=localDate(d);title=title.replace(day[0],' ');}
 const words:Record<string,number>={une:1,un:1,deux:2,trois:3,quatre:4,cinq:5,six:6,sept:7,huit:8,neuf:9,dix:10,onze:11,douze:12,treize:13,quatorze:14,quinze:15,seize:16,'dix-sept':17,'dix-huit':18,'dix-neuf':19,vingt:20,'vingt et une':21,'vingt-deux':22,'vingt-trois':23};
 const match=/(?:^|\s)(?:à\s+)?(\d{1,2})\s*(?:h(?:eures?)?|:)(?:\s*(\d{1,2}))?\b/i.exec(title);
 const word=/(?:^|\s)(?:à\s+)?(vingt et une|vingt-deux|vingt-trois|dix-sept|dix-huit|dix-neuf|une|un|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingt)\s+heures?(?:\s+(et demie|et quart|trente|quinze))?\b/i.exec(title);
 if(match){const h=Number(match[1]),m=Number(match[2]||0);if(h<=23&&m<=59){time=String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');title=title.replace(match[0],' ');}}
 else if(word){const h=words[word[1].toLowerCase()],m=/demie|trente/i.test(word[2]||'')?30:/quart|quinze/i.test(word[2]||'')?15:0;time=String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');title=title.replace(word[0],' ');}
 title=title.replace(/^(?:ajoute(?:r)?\s+|un rendez-vous\s+|rendez-vous\s+)(?:chez\s+)?/i,'').replace(/\s+/g,' ').replace(/^[\s,.:;]+|[\s,.:;]+$/g,'').trim();
 return {title:title||input.trim(),date,time};
}
