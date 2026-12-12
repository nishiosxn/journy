// Keep the appointment title editor independent of layout-viewport keyboard resizing.
// Only use the compact layout when a focused title field loses substantial visible height.
const root=document.documentElement;
const visibleHeight=()=>Math.round(window.visualViewport?.height??window.innerHeight);
const titleFocused=()=>document.activeElement?.id==='draftTitle';
let restingHeight=visibleHeight(),dismissTimer:number|undefined;
function clear(){delete root.dataset.titleKeyboard;root.style.removeProperty('--journy-keyboard-height')}
function measure(){if(!titleFocused()){if(root.dataset.titleKeyboard!=='open')restingHeight=visibleHeight();return}const h=visibleHeight();if(restingHeight-h>100){root.dataset.titleKeyboard='open';root.style.setProperty('--journy-keyboard-height',h+'px')}else clear()}
document.addEventListener('focusin',e=>{if(!(e.target instanceof HTMLInputElement)||e.target.id!=='draftTitle')return;if(dismissTimer!==undefined){clearTimeout(dismissTimer);dismissTimer=undefined}restingHeight=Math.max(restingHeight,visibleHeight());measure()});
document.addEventListener('focusout',e=>{if(!(e.target instanceof HTMLInputElement)||e.target.id!=='draftTitle')return;if(dismissTimer!==undefined)clearTimeout(dismissTimer);dismissTimer=window.setTimeout(()=>{if(!titleFocused()){clear();restingHeight=visibleHeight()}},180)});
window.addEventListener('resize',measure);window.visualViewport?.addEventListener('resize',measure);

export function resetKeyboardIfEditorClosed(){if(!document.getElementById('draftTitle')){clear();restingHeight=visibleHeight()}}
