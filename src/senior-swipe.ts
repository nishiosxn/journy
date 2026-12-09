import * as React from 'react';
import type {ViewSnapshot} from './types';
const key='journy-senior-swipe-v1';
let suppressTouchClickUntil=0;
// Survives the page remount after a successful swipe; a fresh touch or mouse press clears it.
document.addEventListener('touchstart',()=>{suppressTouchClickUntil=0},{capture:true,passive:true});
document.addEventListener('pointerdown',()=>{suppressTouchClickUntil=0},{capture:true,passive:true});
document.addEventListener('click',e=>{if(Date.now()<suppressTouchClickUntil&&e.detail!==0&&e.target instanceof Element&&e.target.closest('.shell.senior,.appointment-overlay')){e.preventDefault();e.stopImmediatePropagation();suppressTouchClickUntil=0}},true);
function enabled(){try{return localStorage.getItem(key)!=='off'}catch{return true}}
export function SwipeSetting(){const [on,setOn]=React.useState(enabled);return React.createElement(React.Fragment,null,React.createElement('label',{className:'setting'},'Navigation gestuelle',React.createElement('input',{type:'checkbox',checked:on,onChange:(e:React.ChangeEvent<HTMLInputElement>)=>{const value=e.currentTarget.checked;try{localStorage.setItem(key,value?'on':'off')}catch{}setOn(value)}})),React.createElement('p',{className:'muted'},'Déplacez le doigt de gauche à droite pour aller vers Ma semaine, ou de droite à gauche pour aller vers Ajouter. Les trois pages sont côte à côte. Les rappels et les champs de saisie restent protégés.'))}
export function useSeniorSwipe(view:ViewSnapshot,focused:boolean){
 const ref=React.useRef<HTMLDivElement>(null),latest=React.useRef(view);latest.current=view;
 React.useEffect(()=>{
  const el=ref.current;if(!el||view.mode!=='senior'||!['today','week','add'].includes(view.page)||view.prefs.wallMode&&!focused)return;
  let start:{id:number,x:number,y:number,at:number,slot:boolean}|null=null;
  const panel=()=>el.querySelector<HTMLElement>('.senior-slide-page:not([data-slide-ghost])');
  const reset=()=>{start=null;const p=panel();if(p){p.style.removeProperty('transform');delete p.dataset.dragX}};
  const slotDialog=()=>latest.current.page==='week'&&!!latest.current.editor&&!latest.current.editing&&!latest.current.reminder&&!!document.querySelector('.appointment-overlay');
  const valid=(slot=false)=>enabled()&&document.visibilityState==='visible'&&!latest.current.reminder&&(slot?slotDialog():!el.inert&&!document.querySelector('.overlay,[role="dialog"]'));
  const down=(e:TouchEvent)=>{reset();if(e.touches.length!==1||!(e.target instanceof Element))return;const target=e.target,slot=!!target.closest('.appointment-overlay');
   if(!(el.contains(target)||slot)||!valid(slot)||target.closest('input,textarea,select,a,[contenteditable],.bar,.senior-bottom-nav,.focus-exit'))return;
   // Calendar cells are tappable; a recognized horizontal gesture cancels the eventual click instead.
   if(target.closest('button')&&!(latest.current.page==='week'&&!slot&&target.closest('.calendar-scroll,.day-detail')))return;
   const t=e.touches[0];if(t.clientX<24||t.clientX>innerWidth-24)return;start={id:t.identifier,x:t.clientX,y:t.clientY,at:Date.now(),slot}
  };
  const next=(dx:number)=>{const v=latest.current;if(v.page==='week')return dx<0?'today':null;if(v.page==='today')return dx>0?'week':v.seniorOnly?null:'add';return dx>0?'today':null};
  const move=(e:TouchEvent)=>{const s=start;if(!s)return;if(e.touches.length!==1||!valid(s.slot)){reset();return}const t=e.touches[0],dx=t.clientX-s.x,dy=t.clientY-s.y;if(t.identifier!==s.id||Math.abs(dy)>36&&Math.abs(dy)>Math.abs(dx)){reset();return}if(Math.abs(dx)>20&&Math.abs(dx)>Math.abs(dy)*1.5){if(e.cancelable)e.preventDefault();if(!s.slot&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const p=panel();if(p){const amount=Math.sign(dx)*Math.min(Math.abs(dx)*.32,p.clientWidth*.22)*(next(dx)?1:.25);p.style.transform='translateX('+amount+'px)';p.dataset.dragX=String(amount)}}}};
  const up=(e:TouchEvent)=>{const s=start;start=null;if(!s||!valid(s.slot)||e.touches.length!==0){reset();return}const t=Array.from(e.changedTouches).find(t=>t.identifier===s.id);if(!t){reset();return}const dx=t.clientX-s.x,dy=t.clientY-s.y;if(Date.now()-s.at>1600||Math.abs(dx)<Math.max(64,Math.min(110,innerWidth*.12))||Math.abs(dx)<Math.abs(dy)*1.7){reset();return}
   const target=next(dx);if(!target||s.slot&&target!=='today'){reset();return}if(e.cancelable)e.preventDefault();suppressTouchClickUntil=Date.now()+450;
   const previous=latest.current.page;latest.current.dispatch('swipeNavigate',[target,s.slot],e);if(latest.current.page===previous)reset()
  };
   document.addEventListener('touchstart',down,{passive:true});document.addEventListener('touchmove',move,{passive:false});document.addEventListener('touchend',up,{passive:false});document.addEventListener('touchcancel',reset);
  return()=>{document.removeEventListener('touchstart',down);document.removeEventListener('touchmove',move);document.removeEventListener('touchend',up);document.removeEventListener('touchcancel',reset)}
 },[view.mode,view.page,view.prefs.wallMode,focused,view.viewScope]);
 return ref
}
