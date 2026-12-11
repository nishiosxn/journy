import type {ViewSnapshot} from './types';
const order=['week','today','add'];
type Slide={ghost:HTMLElement;from:number;to:number;offset:number;scope:number|undefined};
let previous:{mode:string;page:string;scope:number|undefined}|undefined;
let cleanup:(()=>void)|undefined;
export function captureSeniorSlide(view:ViewSnapshot):Slide|undefined{
 const prior=previous;previous={mode:view.mode,page:view.page,scope:view.viewScope};
 // A render, permission change, or modal always removes obsolete visual snapshots.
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
export function playSeniorSlide(slide:Slide|undefined,view:ViewSnapshot){
 if(!slide||slide.scope!==view.viewScope)return;
 const panel=document.querySelector<HTMLElement>('.senior-slide-page:not([data-slide-ghost]):not([data-slide-preview])'),viewport=panel?.parentElement;if(!panel||!viewport||typeof panel.animate!=='function')return;
 const dir=slide.to>slide.from?1:-1,w=viewport.clientWidth;if(!w)return;const {ghost}=slide,offset=Math.max(-w,Math.min(w,slide.offset));viewport.append(ghost);viewport.dataset.sliding='true';viewport.dataset.slideDirection=dir>0?'left':'right';
 const options={duration:400,easing:'cubic-bezier(.22,.75,.22,1)',fill:'both'} as const;
 const incoming=panel.animate([{transform:'translateX('+(dir*w+offset)+'px)'},{transform:'translateX(0px)'}],options);
 const outgoing=ghost.animate([{transform:'translateX('+offset+'px)'},{transform:'translateX('+(-dir*w)+'px)'}],options);
 const finish=()=>{incoming.cancel();outgoing.cancel();ghost.remove();delete viewport.dataset.sliding;delete viewport.dataset.slideDirection;if(cleanup===finish)cleanup=undefined};
 cleanup=finish;void incoming.finished.then(finish,()=>{});void outgoing.finished.catch(()=>{});
}
