import {validPhone,validLastName} from '../shared/birthday-contact.ts';
import type {Birthday,CalendarEvent,Preferences} from './types';
import {isSeniorBirthday,seniorAge} from '../shared/senior-profile.ts';
import {localDate,type DueReminder} from './reminders.ts';
export function validBirthday(b:unknown):b is Birthday {
 if(!b||typeof b!=='object')return false;
 const x=b as Birthday;
 return typeof x.id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x.id)&&typeof x.name==='string'&&!!x.name.trim()&&x.name.length<=100&&typeof x.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&Number.isFinite(Date.parse(x.date))&&new Date(x.date).toISOString().slice(0,10)===x.date&&(x.lastName===undefined||validLastName(x.lastName))&&(x.phone===undefined||validPhone(x.phone));
}
export function birthdayDate(b:Birthday,year:number){
 const md=b.date.slice(5),leap=year%4===0&&(year%100!==0||year%400===0);
 return String(year).padStart(4,'0')+'-'+(md==='02-29'&&!leap?'02-28':md);
}
export function birthdaysOn(items:Birthday[]|undefined,date:string){const all=items||[],senior=all.find(b=>isSeniorBirthday(b.id));return all.filter(b=>birthdayDate(b,Number(date.slice(0,4)))===date&&(!isSeniorBirthday(b.id)||b.date<=date)&&(!senior||isSeniorBirthday(b.id)||b.date!==senior.date||b.name.trim().toLocaleLowerCase('fr-FR')!==senior.name.trim().toLocaleLowerCase('fr-FR')));}
export function nextDay(date:string){const d=new Date(date+'T12:00:00');d.setDate(d.getDate()+1);return localDate(d)}
export function birthdayNotices(items:Birthday[]|undefined,date:string,personal=false){
 return [...birthdaysOn(items,date).map(b=>({b,today:true,text:personal&&isSeniorBirthday(b.id)?'Joyeux anniversaire '+b.name+' ! Vous fêtez vos '+seniorAge(b.date,date)+' ans.':'Aujourd’hui, anniversaire de '+b.name})),...birthdaysOn(items,nextDay(date)).map(b=>({b,today:false,text:personal&&isSeniorBirthday(b.id)?'Demain, c’est votre anniversaire !':'Demain, anniversaire de '+b.name}))];
}
export function birthdayDue(items:Birthday[]|undefined,p:Preferences,now:Date):DueReminder[]{
 if(!p.automatic||now.getHours()<8)return [];
 const date=localDate(now);
 return birthdayNotices(items,date,true).map(({b,today,text})=>{
 const event:CalendarEvent={id:b.id,title:today&&!isSeniorBirthday(b.id)?'Aujourd’hui, c’est l’anniversaire de '+b.name+'. N’oubliez pas de l’appeler !':text,date,time:'08:00',cat:'Famille',author:'Journy',reminder:true};
 return {event,lead:today?0:1440,key:JSON.stringify(['birthday',b.id,date,today?'today':'eve']),due:new Date(date+'T08:00').getTime(),birthday:true};
 });
}
