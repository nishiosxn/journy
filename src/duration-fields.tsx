import * as React from 'react';
import {MAX_EVENT_MINUTES,durationLabel,validDuration,endParts,shiftDay,durationBetween} from '../shared/event-span';
type Unit='1'|'60'|'1440';
const naturalUnit=(n:number,allDay:boolean):Unit=>allDay||n%1440===0?'1440':n%60===0?'60':'1';
const amountFor=(n:number,u:Unit)=>String(n/Number(u));
export function DurationFields({duration,setDuration,date,time,allDay,limit=MAX_EVENT_MINUTES}:{duration:number;setDuration:(n:number)=>void;date:string;time:string;allDay:boolean;limit?:number}){
 const initial=naturalUnit(duration,allDay);
 const [unit,setUnit]=React.useState<Unit>(initial),[amount,setAmount]=React.useState(()=>amountFor(duration,initial));
 const last=React.useRef(duration),input=React.useRef<HTMLInputElement>(null);
 const reset=(n:number)=>{const u=naturalUnit(n,allDay);setUnit(u);setAmount(amountFor(n,u));};
 React.useEffect(()=>{if(last.current!==duration){last.current=duration;reset(duration)}},[duration,allDay]);
 const minutes=Number(amount)*Number(unit),rounded=Math.round(minutes);
 const valid=amount.trim()!==''&&Number.isFinite(minutes)&&Math.abs(rounded-minutes)<1e-7&&validDuration(rounded)&&rounded<=limit&&(!allDay||rounded%1440===0);
 React.useLayoutEffect(()=>{input.current?.setCustomValidity(valid?'':'Indiquez une durée valide, dans la limite affichée.')},[valid]);
 const update=(value:string,u:Unit)=>{setAmount(value);const n=Number(value)*Number(u),r=Math.round(n);if(value.trim()!==''&&Number.isFinite(n)&&Math.abs(r-n)<1e-7&&validDuration(r)&&r<=limit&&(!allDay||r%1440===0)){last.current=r;setDuration(r)}};
 const changeUnit=(u:Unit)=>{setUnit(u);const value=duration/Number(u);update(Number.isInteger(value)||Number.isInteger(value*100)?String(value):'',u)};
 const end=endParts({date,time,duration,allDay}),endDate=allDay?shiftDay(end.date,-1):end.date;
 const changeEnd=(d:string,t:string)=>{if(!d||!t)return;const total=durationBetween(date,allDay?'00:00':time,allDay?shiftDay(d,1):d,allDay?'00:00':t);if(validDuration(total)&&total<=limit){last.current=total;setDuration(total);reset(total)}};
 return <div className="duration-fields"><div className="duration-units duration-value"><label>Durée personnalisée<input ref={input} id="duration" name="durationAmount" type="number" inputMode={allDay?'numeric':'decimal'} min={allDay?1:0.000001} step={allDay?1:'any'} required value={amount} onChange={e=>update(e.currentTarget.value,unit)} onBlur={()=>{if(valid)reset(rounded)}}/></label><label>Unité<select aria-label="Unité de durée" value={unit} onChange={e=>changeUnit(e.currentTarget.value as Unit)}>{!allDay&&<><option value="1">Minutes</option><option value="60">Heures</option></>}<option value="1440">Jours</option></select></label></div><small className="duration-conversion" role="status">{valid?'Durée : '+durationLabel(rounded):'Indiquez une durée valide.'}</small><div className="duration-units"><label>Date de fin{allDay?' (incluse)':''}<input aria-label="Date de fin" type="date" min={date} value={endDate} onChange={e=>changeEnd(e.currentTarget.value,end.time)}/></label>{!allDay&&<label>Heure de fin<input aria-label="Heure de fin" type="time" value={end.time} onChange={e=>changeEnd(end.date,e.currentTarget.value)}/></label>}</div><small>{limit===1440?'Durée maximale : 24 heures pendant la transition.':'Durée maximale : 366 jours.'}</small></div>
}
