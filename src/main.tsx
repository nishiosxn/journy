import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { App,PwaNotice } from './view';
import {CloudRoot} from './cloud-ui';
import { startJourny } from './controller';
import { startPwa,setSeniorMode } from './pwa';
import {armReminderAudio} from './alarm';
import {armPocket,suspendPocket} from './pocket-voice';
import {captureSeniorSlide,playSeniorSlide} from './senior-slide';
import '@fontsource-variable/manrope';
import './styles.css';
import {resetKeyboardIfEditorClosed} from './title-keyboard';
// Detect touch input even when WebKit reports pointer/media features differently; desktop keyboard/browser zoom is untouched.
const touchScreen=window.matchMedia('(pointer: coarse)');const viewport=document.querySelector<HTMLMetaElement>('meta[name=viewport]');const initialViewport=viewport?.content??'';const applyTouchZoom=()=>{const locked=touchScreen.matches||navigator.maxTouchPoints>0||'ontouchstart' in window;document.documentElement.dataset.touchZoom=locked?'off':'on';if(viewport)viewport.content=locked?initialViewport+', maximum-scale=1, user-scalable=no':initialViewport};applyTouchZoom();touchScreen.addEventListener('change',applyTouchZoom);const stopGesture=(e:Event)=>{if(document.documentElement.dataset.touchZoom==='off'&&e.cancelable)e.preventDefault()};document.addEventListener('gesturestart',stopGesture,{passive:false});document.addEventListener('gesturechange',stopGesture,{passive:false});document.addEventListener('touchmove',e=>{if(e.touches.length>1)stopGesture(e)},{passive:false});
const root=createRoot(document.getElementById('app')!);
const notices=createRoot(document.getElementById('pwa-notices')!);
notices.render(<PwaNotice/>);startPwa();armReminderAudio();document.addEventListener('pointerdown',armPocket,{passive:true});document.addEventListener('keydown',armPocket,{passive:true});document.addEventListener('visibilitychange',suspendPocket);window.addEventListener('pagehide',suspendPocket);
const lockedHome=(target:EventTarget|null)=>target instanceof Element&&!!target.closest('.shell.senior');document.addEventListener('touchmove',e=>{if(lockedHome(e.target)&&e.cancelable)e.preventDefault()},{passive:false});
let revision=0,dialogOpen=false,previousFocus:HTMLElement|null=null,previousLabel:string|null=null;
const focusable='button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex="0"]';
function controls(){return Array.from(document.querySelectorAll<HTMLElement>('.overlay [role=dialog] '+focusable.split(',').join(', .overlay [role=dialog] '))).filter(e=>e.getClientRects().length>0&&getComputedStyle(e).visibility==='visible');}
document.addEventListener('keydown',e=>{if(e.key!=='Tab'||!dialogOpen)return;const items=controls();if(!items.length)return;const first=items[0],last=items[items.length-1]!;if(e.shiftKey&&(document.activeElement===first||!items.includes(document.activeElement as HTMLElement))){e.preventDefault();last.focus()}else if(!e.shiftKey&&(document.activeElement===last||!items.includes(document.activeElement as HTMLElement))){e.preventDefault();first.focus()}});
void startJourny(view=>{
 const opening=!!(view.overlay||view.reminder);if(opening&&!dialogOpen){previousFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;previousLabel=previousFocus?.getAttribute('aria-label')||null;}
 const slide=captureSeniorSlide(view);
 setSeniorMode(view.mode==='senior');
 document.documentElement.classList.toggle('senior-scroll-lock',view.mode==='senior');
 flushSync(()=>root.render(<CloudRoot><App key={(view.mode==='senior'&&['today','week'].includes(view.page)||view.mode==='family')?view.mode+'-'+view.page:++revision} view={view}/></CloudRoot>));
 resetKeyboardIfEditorClosed();
 playSeniorSlide(slide,view);
 document.getElementById('startup')?.remove();
 for(const el of document.querySelectorAll<HTMLElement>('.shell,#pwa-notices')){el.inert=opening;}
 if(opening){if(!dialogOpen||!document.querySelector('.overlay')?.contains(document.activeElement)){const first=document.querySelector<HTMLElement>('.overlay #title')||controls().slice(-1)[0];first?.focus();}}
 else if(dialogOpen){if(previousFocus?.isConnected)previousFocus.focus();else if(previousLabel){Array.from(document.querySelectorAll<HTMLElement>('button[aria-label]')).find(e=>e.getAttribute('aria-label')===previousLabel)?.focus();}previousFocus=null;previousLabel=null;}
 dialogOpen=opening;
}).catch(()=>{const startup=document.getElementById('startup');if(startup){startup.replaceChildren();const h=document.createElement('p');h.textContent='Journy ne peut pas lire les données locales.';const p=document.createElement('small');p.textContent='Aucune réinitialisation automatique. Conservez les données et demandez de l’aide à un proche.';const b=document.createElement('button');b.textContent='Réessayer';b.onclick=()=>location.reload();startup.append(h,p,b);}});
