import * as React from 'react';
import {BirthdayPortrait} from './cloud-ui';
import {birthdayDate} from './birthdays';
import {isSeniorBirthday} from '../shared/senior-profile';
import {Pager,usePage} from './family';
import type {ViewSnapshot} from './types';
const fmt=new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'long',year:'numeric'});
const short=new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'long'});
function nextBirthday(date:string,today:string){const y=Number(today.slice(0,4)),b={id:'',name:'',date},d=birthdayDate(b,y);return d>=today?d:birthdayDate(b,y+1)}
export function FamilyBirthdays({view,writable}:{view:ViewSnapshot;writable:boolean}){
 const today=view.today.day,items=(view.data.birthdays||[]).map(b=>({...b,next:nextBirthday(b.date,today)})).sort((a,b)=>a.next.localeCompare(b.next)||a.name.localeCompare(b.name,'fr'));
 const list=React.useRef<HTMLDivElement>(null),[per,setPer]=React.useState(2);
 React.useLayoutEffect(()=>{const el=list.current;if(!el)return;const measure=()=>setPer(Math.max(1,Math.min(6,Math.floor((el.clientHeight+6)/64))));measure();const ro=new ResizeObserver(measure);ro.observe(el);return()=>ro.disconnect()},[]);
 const page=usePage(items.length,per);
 return <section className="family-page birthdays-page"><header className="family-heading"><div><h1>Anniversaires</h1><p className="muted">{items.length} anniversaire{items.length===1?'':'s'} enregistré{items.length===1?'':'s'}</p></div>{writable&&<button className="primary" type="button" onClick={e=>view.dispatch('editBirthday',[],e)}>Ajouter un anniversaire</button>}</header><p className="muted birthday-info">Rappel chaque année, la veille et le jour même.{!writable?' Consultation uniquement.':''}</p><div className="birthday-list" ref={list}>{items.slice(page.start,page.end).map(b=><article key={b.id} className="birthday-row"><BirthdayPortrait birthday={b.id} name={b.name}/><div className="grow"><strong>{b.name}{isSeniorBirthday(b.id)?' · Senior':''}</strong><small>{fmt.format(new Date(b.date+'T12:00:00'))} · Prochain : {short.format(new Date(b.next+'T12:00:00'))}</small></div>{writable&&(!isSeniorBirthday(b.id)||view.canEditSeniorProfile)&&<button type="button" aria-label={'Modifier '+b.name} onClick={e=>view.dispatch('editBirthday',[b.id],e)}>Modifier</button>}</article>)}{items.length===0&&<p className="empty">Aucun anniversaire enregistré.</p>}</div><Pager page={page} label="Anniversaires"/></section>
}
