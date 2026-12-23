import * as React from 'react';
import {MAX_EVENT_MINUTES,durationLabel,validDuration,endParts,shiftDay,durationBetween} from '../shared/event-span';
type Unit='1'|'60'|'1440';
const naturalUnit=(n:number,allDay:boolean):Unit=>allDay?'1440':n%60===0?'60':'1';
export function DurationFields({duration,setDuration,date,time,allDay,allowDays,requestedUnit,setAllDay,limit=MAX_EVENT_MINUTES}:{duration:number;setDuration:(n:number)=>void;date:string;time:string;allDay:boolean;allowDays:boolean;requestedUnit?:Unit;setAllDay:(on:boolean,unit?:Unit)=>void;limit?:number}){
 const initial=requestedUnit??naturalUnit(duration,allDay);
 const [unit,setUnit]=React.useState<Unit>(initial),[amount,setAmount]=React.useState(()=>String(duration/Number(initial)));
 const input=React.useRef<HTMLInputElement>(null);
 const minutes=Number(amount)*Number(unit),rounded=Math.round(minutes);
 const valid=amount.trim()!==''&&Number.isFinite(minutes)&&Math.abs(rounded-minutes)<1e-7&&validDuration(rounded)&&rounded<=limit&&(!allDay||rounded%1440===0);
 React.useLayoutEffect(()=>{input.current?.setCustomValidity(valid?'':'Indiquez une durée valide, dans la limite affichée.')},[valid]);
 const update=(value:string,u:Unit)=>{setAmount(value);const n=Number(value)*Number(u),r=Math.round(n);if(value.trim()!==''&&Number.isFinite(n)&&Math.abs(r-n)<1e-7&&validDuration(r)&&r<=limit&&(!allDay||r%1440===0))setDuration(r)};
 const changeUnit=(u:Unit)=>{if(u==='1440'&&!allDay){setAllDay(true,u);return}if(u!=='1440'&&allDay){setAllDay(false,u);return}setUnit(u);const value=duration/Number(u);update(String(value),u)};
 const end=endParts({date,time,duration,allDay}),endDate=allDay?shiftDay(end.date,-1):end.date;
 const changeEnd=(d:string,t:string)=>{if(!d||!t)return;const total=durationBetween(date,allDay?'00:00':time,allDay?shiftDay(d,1):d,allDay?'00:00':t);if(validDuration(total)&&total<=limit){setDuration(total);const u=naturalUnit(total,allDay);setUnit(u);setAmount(String(total/Number(u)))}};
 return <div className="duration-fields"><div className="duration-units duration-value"><label>Valeur<input ref={input} id="duration" name="durationAmount" type="number" inputMode={allDay?'numeric':'decimal'} min={allDay?1:0.000001} step={allDay?1:'any'} required value={amount} onChange={e=>update(e.currentTarget.value,unit)}/></label><label>Unité<select aria-label="Unité de durée" value={unit} onChange={e=>changeUnit(e.currentTarget.value as Unit)}>{(!allDay||allowDays)&&<><option value="1">Minutes</option><option value="60">Heures</option></>}{(allowDays||allDay)&&<option value="1440">Jours</option>}</select></label></div><small className="duration-conversion" role="status">{valid?(allDay?'Toute la journée · ':'Durée : ')+durationLabel(rounded):'Indiquez une durée valide.'}</small><div className="duration-units"><label>Date de fin{allDay?' (incluse)':''}<input aria-label="Date de fin" type="date" min={date} value={endDate} onChange={e=>changeEnd(e.currentTarget.value,end.time)}/></label>{!allDay&&<label>Heure de fin<input aria-label="Heure de fin" type="time" value={end.time} onChange={e=>changeEnd(end.date,e.currentTarget.value)}/></label>}</div><small>{allDay?'Les créneaux horaires restent disponibles.':limit===1440?'Durée maximale : 24 heures pendant la transition.':'Choisissez Jours pour un événement sans horaire.'}</small></div>
}
