import type {ViewSnapshot} from './types';
const order=['week','today','add'];
type Slide={ghost:HTMLElement;from:number;to:number;offset:number;scope:number|undefined};
let previous:{mode:string;page:string;scope:number|undefined}|undefined;
let cleanup:(()=>void)|undefined;
export function captureSeniorSlide(view:ViewSnapshot):Slide|undefined{
 const prior=previous;previous={mode:view.mode,page:view.page,scope:view.viewScope};
 // Only navigation, a permission change or a modal interrupts an in-flight slide.
 if(prior&&prior.mode===view.mode&&prior.page===view.page&&prior.scope===view.viewScope&&!view.overlay&&!view.reminder)return;
 cleanup?.();cleanup=undefined;
 if(!prior||prior.mode!=='senior'||view.mode!=='senior'||prior.scope!==view.viewScope||prior.page===view.page||view.overlay||view.reminder||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const from=order.indexOf(prior.page),to=order.indexOf(view.page);if(from<0||to<0)return;
 const panel=document.querySelector<HTMLElement>('.senior-slide-page:not([data-slide-ghost]):not([data-slide-preview])');if(!panel)return;
 const ghost=panel.cloneNode(true) as HTMLElement;ghost.setAttribute('data-slide-ghost','');ghost.setAttribute('aria-hidden','true');ghost.inert=true;ghost.style.removeProperty('transform');delete ghost.dataset.dragX;
 for(const node of ghost.querySelectorAll('[id]'))node.removeAttribute('id');
 for(const node of ghost.querySelectorAll('[role], [aria-label], [data-testid]')){node.removeAttribute('role');node.removeAttribute('aria-label');node.removeAttribute('data-testid')}
 // Do not duplicate interactive form controls or active media in the outgoing picture.
 for(const node of ghost.querySelectorAll('input,textarea,select')){const replacement=document.createElement('span');replacement.className='slide-field-snapshot';replacement.textContent=node instanceof HTMLSelectElement?node.selectedOptions[0]?.textContent||'':(node as HTMLInputElement).value;node.replaceWith(replacement)}
 return {ghost,from,to,offset:Number(panel.dataset.dragX)||0,scope:view.viewScope}
}
// Fallback for WebKit builds where Web Animations or its finished promise are unreliable.
export function animateSeniorPanels(panel:HTMLElement,ghost:HTMLElement,inX:number,outFrom:number,outX:number,duration:number,easing:string,onFinish:()=>void):()=>void{
 let stopped=false;let animations:Animation[]=[];let timer=0,frame=0;
 const stop=()=>{if(stopped)return;stopped=true;clearTimeout(timer);cancelAnimationFrame(frame);for(const a of animations)a.cancel();for(const e of [panel,ghost]){e.style.removeProperty('transition');e.style.removeProperty('transform');e.style.removeProperty('will-change')}};
 const done=()=>{if(stopped)return;stop();onFinish()};
 try{if(typeof panel.animate==='function'&&typeof ghost.animate==='function'){const opts={duration,easing,fill:'both'} as const;const a=panel.animate([{transform:'translateX('+inX+'px)'},{transform:'translateX(0px)'}],opts);animations.push(a);const b=ghost.animate([{transform:'translateX('+outFrom+'px)'},{transform:'translateX('+outX+'px)'}],opts);animations.push(b);void a.finished?.then(done,()=>{});void b.finished?.catch(()=>{});timer=window.setTimeout(done,duration+100);return stop}}catch{for(const a of animations)a.cancel();animations=[]}
 panel.style.transform='translateX('+inX+'px)';ghost.style.transform='translateX('+outFrom+'px)';panel.style.willChange=ghost.style.willChange='transform';void panel.offsetWidth;
 frame=requestAnimationFrame(()=>{for(const e of [panel,ghost])e.style.transition='transform '+duration+'ms '+easing;panel.style.transform='translateX(0px)';ghost.style.transform='translateX('+outX+'px)'});
 timer=window.setTimeout(done,duration+100);return stop;
}
export function playSeniorSlide(slide:Slide|undefined,view:ViewSnapshot){
 if(!slide||slide.scope!==view.viewScope)return;
 const panel=document.querySelector<HTMLElement>('.senior-slide-page:not([data-slide-ghost]):not([data-slide-preview])'),viewport=panel?.parentElement;if(!panel||!viewport)return;
 const dir=slide.to>slide.from?1:-1,w=viewport.clientWidth;if(!w)return;const {ghost}=slide,offset=Math.max(-w,Math.min(w,slide.offset));viewport.append(ghost);viewport.dataset.sliding='true';viewport.dataset.slideDirection=dir>0?'left':'right';
 let stop=()=>{};const finish=()=>{stop();ghost.remove();delete viewport.dataset.sliding;delete viewport.dataset.slideDirection;if(cleanup===finish)cleanup=undefined};cleanup=finish;stop=animateSeniorPanels(panel,ghost,dir*w+offset,offset,-dir*w,520,'cubic-bezier(.22,.75,.22,1)',finish);
}
