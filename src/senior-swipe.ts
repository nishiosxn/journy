import * as React from 'react';
import {flushSync} from 'react-dom';
import type {ViewSnapshot} from './types';
const key='journy-senior-swipe-v1';
let suppressTouchClickUntil=0;
// Survives the page remount after a successful swipe; a fresh touch or mouse press clears it.
document.addEventListener('touchstart',()=>{suppressTouchClickUntil=0},{capture:true,passive:true});
document.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||e.pointerType==='pen'||(e as PointerEvent&{sourceCapabilities?:{firesTouchEvents:boolean}}).sourceCapabilities?.firesTouchEvents===false)suppressTouchClickUntil=0},{capture:true,passive:true});
document.addEventListener('click',e=>{if(Date.now()<suppressTouchClickUntil&&e.isTrusted&&e.detail!==0&&e.target instanceof Element&&e.target.closest('.shell.senior,.appointment-overlay,.gift-overlay,.photo-frame')){e.preventDefault();e.stopImmediatePropagation();suppressTouchClickUntil=0}},true);
// Native touch taps on the navigation and gift controls must not turn into a second click on iPad.
let tap:{button:HTMLButtonElement;id:number;x:number;y:number}|null=null;
const touchControls='.senior-bottom-nav button,.gift-overlay button,.album-open,.photo-frame-close';
document.addEventListener('touchstart',e=>{tap=null;if(e.touches.length!==1||!(e.target instanceof Element))return;const b=e.target.closest<HTMLButtonElement>(touchControls),t=e.touches[0];if(b&&!b.disabled)tap={button:b,id:t.identifier,x:t.clientX,y:t.clientY}},{capture:true,passive:true});
document.addEventListener('touchmove',e=>{const t=e.touches[0];if(tap&&(!t||e.touches.length!==1||Math.hypot(t.clientX-tap.x,t.clientY-tap.y)>12))tap=null},{capture:true,passive:true});
document.addEventListener('touchcancel',()=>{tap=null},{capture:true,passive:true});
document.addEventListener('touchend',e=>{const a=tap;tap=null;if(!a||!a.button.isConnected||a.button.disabled||e.touches.length)return;const t=Array.from(e.changedTouches).find(t=>t.identifier===a.id);if(!t||Math.hypot(t.clientX-a.x,t.clientY-a.y)>12)return;if(e.cancelable)e.preventDefault();suppressTouchClickUntil=Date.now()+650;a.button.click()},{capture:true,passive:false});
function enabled(){try{return localStorage.getItem(key)!=='off'}catch{return true}}
export function SwipeSetting(){const [on,setOn]=React.useState(enabled);return React.createElement(React.Fragment,null,React.createElement('label',{className:'setting'},'Navigation gestuelle',React.createElement('input',{type:'checkbox',checked:on,onChange:(e:React.ChangeEvent<HTMLInputElement>)=>{const value=e.currentTarget.checked;try{localStorage.setItem(key,value?'on':'off')}catch{}setOn(value)}})),React.createElement('p',{className:'muted'},'Déplacez le doigt de gauche à droite pour aller vers Ma semaine, ou de droite à gauche pour aller vers Ajouter. Les trois pages sont côte à côte. Les rappels et les champs de saisie restent protégés.'))}
export function useSeniorSwipe(view:ViewSnapshot,focused:boolean){
 const ref=React.useRef<HTMLDivElement>(null),latest=React.useRef(view),[preview,setPreview]=React.useState<string|null>(null);latest.current=view;
 React.useEffect(()=>{
  const el=ref.current;if(!el||view.mode!=='senior'||!['today','week','add'].includes(view.page)||view.prefs.wallMode&&!focused)return;
  let start:{id:number,x:number,y:number,at:number,slot:boolean,horizontal:boolean}|null=null;
  const panel=()=>el.querySelector<HTMLElement>('.senior-slide-page:not([data-slide-ghost]):not([data-slide-preview])');
  const neighbour=()=>el.querySelector<HTMLElement>('[data-slide-preview]');
  let settling:Animation[]=[];
  const clear=()=>{settling.forEach(a=>a.cancel());settling=[];const p=panel();if(p){p.style.removeProperty('transform');delete p.dataset.dragX}setPreview(null)};
  const reset=(animate=false)=>{start=null;const p=panel(),n=neighbour();if(animate&&p&&n&&p.dataset.dragX&&typeof p.animate==='function'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const x=Number(p.dataset.dragX),edge=Number(n.dataset.edge);settling=[p.animate([{transform:'translateX('+x+'px)'},{transform:'translateX(0px)'}],{duration:280,easing:'ease-out',fill:'forwards'}),n.animate([{transform:'translateX('+(edge+x)+'px)'},{transform:'translateX('+edge+'px)'}],{duration:280,easing:'ease-out',fill:'forwards'})];const animations=settling;void animations[0].finished.then(()=>{if(settling===animations)clear()},()=>{});void animations[1].finished.catch(()=>{});}else clear()};
  const slotDialog=()=>latest.current.page==='week'&&!!latest.current.editor&&!latest.current.editing&&!latest.current.reminder&&!!document.querySelector('.appointment-overlay');
  const valid=(slot=false)=>enabled()&&document.visibilityState==='visible'&&!latest.current.reminder&&(slot?slotDialog():!el.inert&&!document.querySelector('.overlay,[role="dialog"]'));
  const down=(e:TouchEvent)=>{reset();if(e.touches.length!==1||!(e.target instanceof Element))return;const target=e.target,slot=!!target.closest('.appointment-overlay');
   if(!(el.contains(target)||slot)||!valid(slot)||target.closest('input,textarea,select,a,[contenteditable],.bar,.senior-bottom-nav,.focus-exit'))return;
   // Calendar cells are tappable; a recognized horizontal gesture cancels the eventual click instead.
   if(target.closest('button')&&!(latest.current.page==='week'&&!slot&&target.closest('.calendar-scroll,.day-detail,.simple-week'))&&!target.closest('.rc32-today .event,.album-open'))return;
   const t=e.touches[0];if(t.clientX<24||t.clientX>innerWidth-24)return;start={id:t.identifier,x:t.clientX,y:t.clientY,at:Date.now(),slot,horizontal:false}
  };
  const next=(dx:number)=>{const v=latest.current;if(v.page==='week')return dx<0?'today':null;if(v.page==='today')return dx>0?'week':v.seniorOnly&&!v.seniorCanAdd?null:'add';return dx>0?'today':null};
  const move=(e:TouchEvent)=>{const s=start;if(!s)return;if(e.touches.length!==1||!valid(s.slot)){reset();return}const t=e.touches[0],dx=t.clientX-s.x,dy=t.clientY-s.y;if(t.identifier!==s.id||!s.horizontal&&Math.abs(dy)>36&&Math.abs(dy)>Math.abs(dx)){reset();return}if(s.horizontal||Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)*1.5){s.horizontal=true;if(e.cancelable)e.preventDefault();if(!s.slot&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const p=panel();if(p){const target=next(dx),w=p.clientWidth,amount=target?Math.max(-w,Math.min(w,dx)):Math.sign(dx)*Math.min(28,Math.abs(dx)*.12);if(target){if(neighbour()?.dataset.seniorPage!==target)flushSync(()=>setPreview(target));const n=neighbour();if(n){const edge=dx>0?-w:w;n.dataset.edge=String(edge);n.style.transform='translateX('+(edge+amount)+'px)';n.style.visibility='visible'}}else if(neighbour())flushSync(()=>setPreview(null));p.style.transform='translateX('+amount+'px)';p.dataset.dragX=String(amount)}}}};
  const up=(e:TouchEvent)=>{const s=start;start=null;if(!s||!valid(s.slot)||e.touches.length!==0){reset();return}const t=Array.from(e.changedTouches).find(t=>t.identifier===s.id);if(!t){reset();return}const dx=t.clientX-s.x,dy=t.clientY-s.y;if(s.horizontal){if(e.cancelable)e.preventDefault();suppressTouchClickUntil=Date.now()+450}if(Math.abs(dx)<Math.max(64,Math.min(160,innerWidth*.22))&&!(Math.abs(dx)>64&&Date.now()-s.at<300)||Math.abs(dx)<Math.abs(dy)*1.7){reset(true);return}
   const target=next(dx);if(!target||s.slot&&target!=='today'){reset(true);return}if(e.cancelable)e.preventDefault();suppressTouchClickUntil=Date.now()+450;
   const previous=latest.current.page;latest.current.dispatch('swipeNavigate',[target,s.slot],e);if(el.isConnected&&latest.current.page===previous)reset(true)
  };
   document.addEventListener('touchstart',down,{passive:true});document.addEventListener('touchmove',move,{passive:false});document.addEventListener('touchend',up,{passive:false});const cancel=()=>reset(true);document.addEventListener('touchcancel',cancel);document.addEventListener('visibilitychange',cancel);
  return()=>{document.removeEventListener('touchstart',down);document.removeEventListener('touchmove',move);document.removeEventListener('touchend',up);document.removeEventListener('touchcancel',cancel);document.removeEventListener('visibilitychange',cancel);settling.forEach(a=>a.cancel())}
 },[view.mode,view.page,view.prefs.wallMode,focused,view.viewScope]);
 return {ref,preview}
}
