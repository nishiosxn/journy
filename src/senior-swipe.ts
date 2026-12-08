import * as React from 'react';
import type {ViewSnapshot} from './types';
const key='journy-senior-swipe-v1';
function enabled(){try{return localStorage.getItem(key)!=='off'}catch{return true}}
export function SwipeSetting(){const [on,setOn]=React.useState(enabled);return React.createElement(React.Fragment,null,React.createElement('label',{className:'setting'},'Navigation gestuelle',React.createElement('input',{type:'checkbox',checked:on,onChange:(e:React.ChangeEvent<HTMLInputElement>)=>{const value=e.currentTarget.checked;try{localStorage.setItem(key,value?'on':'off')}catch{}setOn(value)}})),React.createElement('p',{className:'muted'},'Depuis Aujourd’hui, glissez vers la gauche pour Ma semaine et vers la droite pour Ajouter. Les boutons restent disponibles. Les gestes sont suspendus pendant un formulaire ou un rappel.'))}
export function useSeniorSwipe(view:ViewSnapshot,focused:boolean){
 const ref=React.useRef<HTMLDivElement>(null),latest=React.useRef(view);latest.current=view;
 React.useEffect(()=>{
  const el=ref.current;if(!el||view.mode!=='senior'||!['today','week'].includes(view.page)||view.prefs.wallMode&&!focused)return;
  let start:{id:number,x:number,y:number,at:number}|null=null;
  const blocked=(target:EventTarget|null)=>!(target instanceof Element)||!!target.closest('button,input,textarea,select,a,[contenteditable],.bar,.senior-bottom-nav,.focus-exit,.calendar-scroll,.day-detail,.overlay');
  const valid=()=>enabled()&&!el.inert&&!document.querySelector('.overlay,[role="dialog"]')&&document.visibilityState==='visible';
  const reset=()=>{start=null};
  const down=(e:TouchEvent)=>{reset();if(e.touches.length!==1||!valid()||blocked(e.target))return;const t=e.touches[0];if(t.clientX<24||t.clientX>innerWidth-24)return;start={id:t.identifier,x:t.clientX,y:t.clientY,at:Date.now()}};
  const move=(e:TouchEvent)=>{if(!start)return;if(e.touches.length!==1||!valid()){reset();return}const t=e.touches[0],dx=t.clientX-start.x,dy=t.clientY-start.y;if(t.identifier!==start.id||Math.abs(dy)>36&&Math.abs(dy)>Math.abs(dx)){reset();return}if(Math.abs(dx)>24&&Math.abs(dx)>Math.abs(dy)*1.5&&e.cancelable)e.preventDefault()};
  const up=(e:TouchEvent)=>{const s=start;reset();if(!s||!valid()||e.touches.length!==0)return;const t=Array.from(e.changedTouches).find(t=>t.identifier===s.id);if(!t)return;const dx=t.clientX-s.x,dy=t.clientY-s.y;if(Date.now()-s.at>1200||Math.abs(dx)<Math.max(64,Math.min(110,innerWidth*.12))||Math.abs(dx)<Math.abs(dy)*1.7)return;
   const v=latest.current;const next=v.page==='today'?(dx<0?'week':v.seniorOnly?null:'add'):v.page==='week'&&dx>0?'today':null;if(!next)return;if(e.cancelable)e.preventDefault();v.dispatch('go',[next],e)
  };
  el.addEventListener('touchstart',down,{passive:true});el.addEventListener('touchmove',move,{passive:false});el.addEventListener('touchend',up,{passive:false});el.addEventListener('touchcancel',reset);
  return()=>{el.removeEventListener('touchstart',down);el.removeEventListener('touchmove',move);el.removeEventListener('touchend',up);el.removeEventListener('touchcancel',reset)}
 },[view.mode,view.page,view.prefs.wallMode,focused,view.viewScope]);
 return ref
}
