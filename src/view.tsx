import * as React from 'react';
import type { Dispatch, ViewSnapshot } from './types';
import { subscribe,snapshot,setWakeEnabled,installApp,checkUpdate,applyUpdate,storageMessage } from './pwa';

// Compatibility adapter: preserve the V0.3 visual templates while React owns DOM creation,
// event handlers and component lifecycle. No eval, inline event attributes or live innerHTML.
type UiEvent = React.SyntheticEvent<HTMLElement>;
const propertyNames: Record<string,string> = {class:'className',for:'htmlFor',tabindex:'tabIndex',maxlength:'maxLength',readonly:'readOnly',colspan:'colSpan','stroke-width':'strokeWidth','stroke-linecap':'strokeLinecap','stroke-linejoin':'strokeLinejoin','fill-opacity':'fillOpacity','font-size':'fontSize','text-anchor':'textAnchor'};
const booleanAttrs = new Set(['required','disabled','multiple','readonly','autofocus']);
const actionNames = new Set('addSelected advance backStep cancelEdited changeRole closeModal deletePhoto dictate editEvent go invite openCalEvent pickDate pref preset previewTomorrow readDay removeEvent removeMessage resetDemo revoke selectDay sendMessage shift showReminder speakReminder submitEvent submitPhoto switchMode'.split(' '));
function camel(s:string):string {return s.startsWith('--')?s:s.replace(/-([a-z])/g,(_,x:string)=>x.toUpperCase());}
function styleProps(el:HTMLElement|SVGElement):React.CSSProperties {const result:Record<string,string>={};for(let i=0;i<el.style.length;i++){const k=el.style.item(i);result[camel(k)]=el.style.getPropertyValue(k).trim();}return result as React.CSSProperties;}
export function handleCommand(command:string,event:UiEvent,dispatch:Dispatch):void {
  if(command.startsWith('event.stopPropagation();')){event.stopPropagation();command=command.slice('event.stopPropagation();'.length);}
  const target=event.currentTarget as HTMLInputElement;
  const assignment=/^draft\.(cat|date|duration|time|title)=(this\.value|Number\(this\.value\))$/.exec(command);
  if(assignment){dispatch('draft.'+assignment[1],[assignment[2].startsWith('Number')?Number(target.value):target.value],event);return;}
  const call=/^([A-Za-z]+)\((.*)\)$/.exec(command);if(!call||!actionNames.has(call[1]))return;
  const args:unknown[]=[];let remaining=call[2].trim();
  while(remaining){const match=/^(?:'([^']*)'|(-?\d+)|(this\.checked|this\.value|Number\(this\.value\)|event))(?:\s*,\s*|$)/.exec(remaining);if(!match)return;
    args.push(match[1]!==undefined?match[1]:match[2]!==undefined?Number(match[2]):match[3]==='event'?event:match[3]==='this.checked'?target.checked:match[3]==='this.value'?target.value:Number(target.value));remaining=remaining.slice(match[0].length);
  }
  dispatch(call[1],args,event);
}
function toReact(node:Node,dispatch:Dispatch,key:string):React.ReactNode {
  if(node.nodeType===Node.TEXT_NODE)return node.textContent;if(!(node instanceof Element))return null;
  const tag=node.localName;if(['script','iframe','object','embed','style','link'].includes(tag))return null;
  const props:Record<string,unknown>={key};
  for(const a of Array.from(node.attributes)){
    const n=a.name,v=a.value;
    if(['onclick','oninput','onchange','onsubmit'].includes(n)){const eventName={onclick:'onClick',oninput:'onInput',onchange:'onChange',onsubmit:'onSubmit'}[n]!;props[eventName]=(e:UiEvent)=>handleCommand(v,e,dispatch);continue;}
    if(n.startsWith('on'))continue;
    if(n==='style'){props.style=styleProps(node as HTMLElement|SVGElement);continue;}
    if(n==='selected')continue;
    if(n==='checked'){props.defaultChecked=true;continue;}
    if(n==='value'&&tag==='input'){props.defaultValue=v;continue;}
    if(booleanAttrs.has(n)){props[propertyNames[n]||n]=true;continue;}
    props[propertyNames[n]||n]=v;
  }
  if(tag==='select'){const selected=node.querySelector('option[selected]');if(selected)props.defaultValue=selected.getAttribute('value')??selected.textContent??'';}
  return React.createElement(tag,props,...Array.from(node.childNodes).map((child,i)=>toReact(child,dispatch,key+'.'+i)));
}
export function Template({html,dispatch}:{html:string;dispatch:Dispatch}){const template=document.createElement('template');template.innerHTML=html;return <div style={{display:"contents"}}>{Array.from(template.content.childNodes).map((node,i)=>toReact(node,dispatch,String(i)))}</div>;}
function Header({view}:{view:ViewSnapshot}){return <header className="bar"><div className="brand"><span className="mark" aria-hidden="true">♡</span>journy <span className="demo">V0.5 · démo</span></div><div className="actions" style={{margin:0}}>{(['senior','family'] as const).map(mode=><button key={mode} type="button" className={view.mode===mode?'active':''} onClick={e=>view.dispatch('switchMode',[mode],e)}>{mode==='senior'?'Senior':'Famille'}</button>)}</div></header>;}
function SeniorNavigation({view}:{view:ViewSnapshot}){const links=[['today','Aujourd’hui'],['week','Ma semaine'],['add','＋ Ajouter']] as const;return <nav className="nav" aria-label="Navigation senior">{links.map(([page,label])=><button key={page} type="button" className={view.page===page?'active':''} onClick={e=>view.dispatch('go',[page],e)}>{label}</button>)}</nav>;}
function SeniorInterface({view}:{view:ViewSnapshot}){return <div style={{display:"contents"}}><Template html={view.content} dispatch={view.dispatch}/><SeniorNavigation view={view}/></div>;}
const familyLinks=[['dashboard','Vue d’ensemble'],['calendar','Calendrier'],['reminders','Rappels'],['photos','Photos'],['messages','Petits mots'],['members','Membres'],['settings','Paramètres']] as const;
function DeviceSettings(){const s=React.useSyncExternalStore(subscribe,snapshot);return <section className="panel settings pwa-settings"><h2>Application sur la tablette</h2><p className="muted">{s.ready?'Disponible hors connexion après chargement.':'Préparation du mode hors connexion…'}</p><label className="setting">Maintenir l’écran allumé en mode senior<input type="checkbox" checked={s.wakeEnabled} onChange={e=>setWakeEnabled(e.currentTarget.checked)}/></label><p className="muted">{s.wakeSupported?'Le maintien dépend du système et de la visibilité de Journy.':'Maintien de l’écran non pris en charge par ce navigateur.'}</p>{!s.installed&&<button type="button" onClick={()=>void installApp()}>{s.installable?'Installer Journy':'Comment installer Journy ?'}</button>}<p className="muted">Sur iPad : Safari → Partager → Sur l’écran d’accueil.</p><button type="button" onClick={()=>void checkUpdate()}>Vérifier les mises à jour</button>{s.update&&<button className="primary" type="button" onClick={()=>void applyUpdate()}>Installer la mise à jour</button>}<p role="status" className="muted">{s.message||storageMessage()}</p></section>}
function FamilyInterface({view}:{view:ViewSnapshot}){return <div className="familylayout"><nav className="side" aria-label="Navigation famille">{familyLinks.map(([page,label])=><button type="button" key={page} className={view.page===page?'active':''} onClick={e=>view.dispatch('go',[page],e)}>{label}</button>)}</nav><section className="content"><Template html={view.content} dispatch={view.dispatch}/><div className="status" role="status">{view.status}</div>{view.page==='settings'&&<DeviceSettings/>}</section></div>;}
export function PwaNotice(){const s=React.useSyncExternalStore(subscribe,snapshot);return <>{!s.online&&<div className="pwa-notice" role="status">Hors connexion · Données de cet appareil</div>}{s.update&&<div className="pwa-notice" role="status">Une nouvelle version est prête. <button type="button" onClick={()=>void applyUpdate()}>Mettre à jour</button></div>}</>;}

export function App({view}:{view:ViewSnapshot}){return <div style={{display:"contents"}}><div className={'shell '+(view.mode==='senior'?'senior':'')}><Header view={view}/>{view.mode==='senior'?<SeniorInterface view={view}/>:<FamilyInterface view={view}/>}<footer className="footer">Journy V0.5 · Données fictives · Stockage local uniquement · Aucun compte réel</footer></div><Template html={view.overlay} dispatch={view.dispatch}/></div>;}
