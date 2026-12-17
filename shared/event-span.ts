// Civil calendar arithmetic: days are calendar days, including DST changes.
export const MAX_EVENT_MINUTES=366*1440;
export const validDuration=(n:unknown):n is number=>typeof n==='number'&&Number.isInteger(n)&&n>=1&&n<=MAX_EVENT_MINUTES;
export type Span={date:string;time:string;duration?:number;allDay?:boolean};
const civil=(d:string,t='00:00')=>Date.parse(d+'T'+t+':00Z')/60000;
export function eventDuration(e:Span){return validDuration(e.duration)?e.duration:60}
export function eventStart(e:Span){return civil(e.date,e.allDay?'00:00':e.time)}
export function eventEnd(e:Span){return eventStart(e)+eventDuration(e)}
export function endParts(e:Span){const s=new Date(eventEnd(e)*60000).toISOString();return {date:s.slice(0,10),time:s.slice(11,16)}}
export function durationBetween(date:string,time:string,endDate:string,endTime:string){return civil(endDate,endTime)-civil(date,time)}
export function shiftDay(date:string,n:number){return new Date((civil(date)+1440*n)*60000).toISOString().slice(0,10)}
export function daySegment(e:Span,day:string){const d=civil(day),start=eventStart(e),end=eventEnd(e);if(!Number.isFinite(start)||!Number.isFinite(d)||start>=d+1440||end<=d)return null;return {top:Math.max(0,start-d),end:Math.min(1440,end-d),carry:start<d,continues:end>d+1440}}
export const occursOn=(e:Span,day:string)=>daySegment(e,day)!==null;
export function durationParts(n:number){return {days:Math.floor(n/1440),hours:Math.floor(n%1440/60),minutes:n%60}}
export function durationLabel(n:number){const p=durationParts(n);return [p.days?p.days+' j':'',p.hours?p.hours+' h':'',p.minutes?p.minutes+' min':''].filter(Boolean).join(' ')||'0 min'}
export function lastEventDay(e:Span,day:string){return day>e.date&&occursOn(e,day)&&!occursOn(e,shiftDay(day,1))}
export function eventDayTime(e:Span,day:string){return lastEventDay(e,day)?'Dernier jour':e.allDay?'Journée':e.date<day?'En cours':e.time.replace(':','h')}
export function endLabel(e:Span){const end=endParts(e),date=e.allDay?shiftDay(end.date,-1):end.date;return new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'))+(e.allDay?'':' à '+end.time.replace(':','h'))}
export function multiDay(e:Span){return e.allDay||occursOn(e,shiftDay(e.date,1))}

export function spanFinished(e:Span,now:Date){const date=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-'),time=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');return eventEnd(e)<=civil(date,time)}

/** New-format payloads must not be written while older clients are still supported. */
export function extendedEventRecord(record:unknown):boolean{
 if(!record||typeof record!=='object')return false;
 const e=record as Record<string,unknown>;
 return Object.prototype.hasOwnProperty.call(e,'allDay')||(typeof e.duration==='number'&&e.duration>1440);
}
export function allowCalendarRecord(record:unknown,enabled:boolean):boolean{return enabled||!extendedEventRecord(record)}
