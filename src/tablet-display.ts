// Device-local settings; never part of the family snapshot or Convex.
type OrientationAPI={lock?:(value:'landscape')=>Promise<void>;unlock?:()=>void};
type FullDoc=Document&{webkitFullscreenElement?:Element|null;webkitFullscreenEnabled?:boolean;webkitExitFullscreen?:()=>Promise<void>|void};
type FullEl=HTMLElement&{webkitRequestFullscreen?:()=>Promise<void>|void};
const doc=document as FullDoc,root=document.documentElement as FullEl;
const key='journy-tablet-display-v1',media=matchMedia('(display-mode: fullscreen)');
const standalone=matchMedia('(display-mode: standalone)');
const installedApp=()=>media.matches||standalone.matches||!!(navigator as Navigator&{standalone?:boolean}).standalone;
const orient=()=>screen.orientation as OrientationAPI|undefined;
function read(){try{const p=JSON.parse(localStorage.getItem(key)||'{}');return {immersive:typeof p.immersive==='boolean'?p.immersive:installedApp(),landscape:p.landscape===true}}catch{return {immersive:installedApp(),landscape:false}}}
const actual=()=>!!(doc.fullscreenElement||doc.webkitFullscreenElement),supported=()=>!!(typeof root.requestFullscreen==='function'&&doc.fullscreenEnabled!==false||typeof root.webkitRequestFullscreen==='function'&&doc.webkitFullscreenEnabled!==false);
let state={...read(),native:actual(),installed:media.matches,available:supported(),landscapeAvailable:typeof orient()?.lock==='function',locked:false,message:''};
const listeners=new Set<()=>void>();const set=(patch:Partial<typeof state>)=>{state={...state,...patch};listeners.forEach(f=>f())};
export const tabletSnapshot=()=>state;
export const subscribeTablet=(fn:()=>void)=>{listeners.add(fn);return()=>{listeners.delete(fn)}};
function save(patch:{immersive?:boolean;landscape?:boolean}){const p={immersive:state.immersive,landscape:state.landscape,...patch};try{localStorage.setItem(key,JSON.stringify(p))}catch{}set(p)}
let orientationEpoch=0,resumePending=true,requesting=false;
function releaseOrientation(){orientationEpoch++;try{orient()?.unlock?.()}catch{}set({locked:false})}
async function tryLandscape(){if(!state.landscape)return;const token=++orientationEpoch;const api=orient();if(!api?.lock){set({locked:false,message:'Verrouillage non pris en charge : utilisez la rotation de la tablette.'});return}try{await api.lock('landscape');if(token!==orientationEpoch||!state.landscape){if(!state.landscape||!actual()&&!media.matches)try{api.unlock?.()}catch{}return}set({locked:true,message:''})}catch{if(token===orientationEpoch)set({locked:false,message:'Le système refuse le verrouillage : utilisez les réglages de rotation de la tablette.'})}}
function sync(){const native=actual(),installed=media.matches;const was=state.native;set({native,installed,available:supported()});if(was&&!native)releaseOrientation()}
doc.addEventListener('fullscreenchange',sync);doc.addEventListener('webkitfullscreenchange',sync);media.addEventListener?.('change',sync);
export function setImmersive(value:boolean){save({immersive:value});if(!value)void exitImmersive();else{resumePending=true;set({message:''});void enterImmersive()}}
export function setLandscape(value:boolean){save({landscape:value});if(!value){releaseOrientation();set({message:''})}else if(actual()||media.matches)void tryLandscape();else set({message:'Le verrouillage sera tenté lors de l’entrée en plein écran.'})}
// Installed fullscreen is applied by the OS at launch via the manifest.
// The Fullscreen API needs transient user activation: request on the first safe touch
// anywhere in Journy, independently of the senior focus/header preference.
function markResume(){resumePending=true;if(state.immersive&&(actual()||media.matches)&&!state.locked)void tryLandscape()}
window.addEventListener('pageshow',markResume);
doc.addEventListener('visibilitychange',()=>{if(doc.visibilityState==='hidden')resumePending=true;else markResume()});
function safeGesture(e:Event){if(!resumePending||!state.immersive||requesting||doc.visibilityState!=='visible'||actual()||media.matches||!supported())return;const t=e.target;if(!(t instanceof Element)||!t.closest('.shell')||t.closest('input,textarea,select,[contenteditable],.wizard,.focus-exit,.overlay,.account-dialog,[inert],[data-system-fullscreen-control]')||doc.querySelector('.overlay,.account-dialog,.gift-overlay'))return;void enterImmersive()}
doc.addEventListener('click',safeGesture,true);
doc.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){if(!e.repeat&&!e.isComposing)safeGesture(e)}},true);
// Call only from an explicit interaction, except for already installed fullscreen.
export async function enterImmersive(force=false){if(!force&&!state.immersive)return;if(actual()||media.matches){resumePending=false;if(!state.locked)await tryLandscape();return}if(requesting)return;if(!supported()){set({message:'Plein écran système indisponible : essayez l’application installée ou les réglages de la tablette.'});return}requesting=true;try{if(typeof root.requestFullscreen==='function')await root.requestFullscreen({navigationUI:'hide'});else await root.webkitRequestFullscreen?.();sync();if(!actual()&&!media.matches){set({message:'Le navigateur n’a pas confirmé le plein écran.'});return}if(!state.immersive){await exitImmersive();return}resumePending=false;set({message:''});await tryLandscape()}catch{sync();set({message:'Plein écran refusé par le navigateur. Réessayez par un toucher ou installez Journy.'})}finally{requesting=false}}
export async function exitImmersive(){resumePending=false;releaseOrientation();try{if(doc.fullscreenElement)await doc.exitFullscreen();else if(doc.webkitFullscreenElement)await doc.webkitExitFullscreen?.()}catch{}sync();if(media.matches&&!actual())set({message:'Le mode plein écran de l’application installée dépend du système ; quitter Journy pour retrouver les barres.'});else set({message:''})}
