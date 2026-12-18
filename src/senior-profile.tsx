import * as React from 'react';
import {SeniorPortrait} from './cloud-ui';
import {SENIOR_BIRTHDAY_ID,isSeniorBirthday,seniorAge} from '../shared/senior-profile';
import {birthdayDate} from './birthdays';
import type {ViewSnapshot} from './types';
const fmt=new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'long',year:'numeric'});
const pretty=(date:string)=>fmt.format(new Date(date+'T12:00:00'));
export function SeniorProfile({view}:{view:ViewSnapshot}){
 const birthday=view.data.birthdays?.find(b=>isSeniorBirthday(b.id)),today=view.today.day,y=Number(today.slice(0,4));
 const next=birthday?(birthdayDate(birthday,y)>=today?birthdayDate(birthday,y):birthdayDate(birthday,y+1)):null;
 return <section className="panel senior-profile"><div className="senior-profile-head"><SeniorPortrait name={birthday?.name||view.prefs.seniorName||"Senior"}/><div><p className="eyebrow">Votre proche</p><h2>Profil du senior</h2><strong className="senior-profile-name">{birthday?.name||view.prefs.seniorName||'Senior'}{birthday?.lastName?' '+birthday.lastName:''}</strong></div>{view.canEditSeniorProfile&&<button type="button" className="primary" onClick={e=>view.dispatch('editBirthday',[SENIOR_BIRTHDAY_ID],e)}>Modifier les informations</button>}</div><dl className="senior-profile-info"><div><dt>Date de naissance</dt><dd>{birthday?pretty(birthday.date):'Non renseignée'}</dd></div><div><dt>Âge</dt><dd>{birthday?seniorAge(birthday.date,today)+' ans':'—'}</dd></div>{birthday?.phone&&<div><dt>Téléphone</dt><dd>{birthday.phone}</dd></div>}<div><dt>Prochain anniversaire</dt><dd>{next?pretty(next):'—'}</dd></div></dl>{view.canEditSeniorProfile&&<details><summary>Photo de profil</summary><SeniorPortrait name={birthday?.name||view.prefs.seniorName||"Senior"} editable/></details>}<p className="muted">{birthday?'Journy souhaite automatiquement son anniversaire sur la tablette. Les réglages de rappels et de voix s’appliquent.':'Renseignez le prénom et la date de naissance pour activer le souhait d’anniversaire personnalisé.'}</p>{!view.canEditSeniorProfile&&<small>Modification réservée à l’administrateur, après la mise à jour du serveur.</small>}</section>
}
