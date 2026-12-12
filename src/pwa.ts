import { flushStorage, getStorageError } from './storage';
import {cloudBridge} from './cloud-bridge';
import {BUILD} from './version';
type InstallEvent=Event & {prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>};
type Wake= {released:boolean;release:()=>Promise<void>;addEventListener:(name:string,fn:()=>void)=>void};
type PwaState={online:boolean;ready:boolean;update:boolean;applying:boolean;installable:boolean;installed:boolean;wakeSupported:boolean;wakeEnabled:boolean;wakeActive:boolean;message:string;remoteBuild?:string};
const readWake=()=>{try{return localStorage.getItem('journy-beta-wake')!=='off'}catch{return true}};
let state:PwaState={online:navigator.onLine,ready:false,update:false,applying:false,installable:false,installed:matchMedia('(display-mode: fullscreen)').matches||matchMedia('(display-mode: standalone)').matches||!!(navigator as Navigator & {standalone?:boolean}).standalone,wakeSupported:'wakeLock' in navigator,wakeEnabled:readWake(),wakeActive:false,message:''};
const listeners=new Set<()=>void>();const set=(patch:Partial<PwaState>)=>{state={...state,...patch};listeners.forEach(fn=>fn());};
export const subscribe=(fn:()=>void)=>{listeners.add(fn);return()=>{listeners.delete(fn)}};
export const snapshot=()=>state;
let registration:ServiceWorkerRegistration|undefined,installEvent:InstallEvent|undefined,wake:Wake|undefined,senior=true,requesting=false,applyRequested=false,started=false,applying=false;let checking:Promise<void>|undefined,lastCheck=0;
let requestedWorker:ServiceWorker|undefined,applyTimer:number|undefined,reloading=false;
function resetApply(message:string){applyRequested=false;applying=false;requestedWorker=undefined;if(applyTimer!==undefined){clearTimeout(applyTimer);applyTimer=undefined}set({message,applying:false,update:!!registration?.waiting&&!!navigator.serviceWorker.controller});}
function reloadWhenActivated(){if(!applyRequested||!requestedWorker||reloading)return;const worker=requestedWorker;if(navigator.serviceWorker.controller!==worker&&!(registration?.active===worker&&worker.state==='activated'))return;reloading=true;if(applyTimer!==undefined)clearTimeout(applyTimer);location.reload();}
async function syncWake(){
  const wanted=senior&&state.wakeEnabled&&state.wakeSupported&&document.visibilityState==='visible';
  if(!wanted){if(wake&&!wake.released)await wake.release().catch(()=>{});wake=undefined;set({wakeActive:false});return;}
  if(requesting||(wake&&!wake.released))return;requesting=true;
  try{const api=(navigator as unknown as {wakeLock:{request:(kind:string)=>Promise<Wake>}}).wakeLock;const acquired=await api.request('screen');if(!senior||!state.wakeEnabled||document.visibilityState!=='visible'){await acquired.release();return;}wake=acquired;set({wakeActive:true});acquired.addEventListener('release',()=>{if(wake===acquired){wake=undefined;set({wakeActive:false});}});}catch{set({wakeActive:false});}finally{requesting=false;}
}
export function setSeniorMode(value:boolean){if(senior!==value){senior=value;void syncWake();}}
export function setWakeEnabled(value:boolean){try{localStorage.setItem('journy-beta-wake',value?'on':'off');}catch{}set({wakeEnabled:value});void syncWake();}
export async function installApp(){if(!installEvent){set({message:'Utilisez le menu du navigateur : Ajouter à l’écran d’accueil.'});return;}try{await installEvent.prompt();await installEvent.userChoice;}catch{}finally{installEvent=undefined;set({installable:false});}}
export async function checkUpdate(automatic=false){
 if(!navigator.onLine){if(!automatic)set({message:'Vérification indisponible hors connexion.'});return;}
 if(!registration){if(!automatic)set({message:'Mise à jour indisponible pour le moment.'});return;}
 if(checking)return checking;
 if(automatic&&lastCheck&&Date.now()-lastCheck>=0&&Date.now()-lastCheck<60000)return;
 lastCheck=Date.now();
 checking=(async()=>{let remote:string|undefined;try{const u=new URL('release.json',document.baseURI);u.searchParams.set('check',String(Date.now()));const response=await fetch(u,{cache:'no-store',credentials:'same-origin'});if(response.ok){const data=await response.json();if(typeof data.revision==='string'&&/^[a-f0-9]{40}$/.test(data.revision))remote=data.revision}}catch{}try{await registration!.update();set({remoteBuild:remote,update:!!registration?.waiting&&!!navigator.serviceWorker.controller});if(!automatic)set({message:registration?.waiting?'Une mise à jour est prête.':registration?.installing?'Une nouvelle version se prépare.':remote&&remote!==BUILD?'Nouvelle compilation détectée ('+remote.slice(0,7)+'). Fermez puis rouvrez Journy et vérifiez à nouveau, sans effacer vos données.':remote?'Votre compilation est à jour.':'Vérification effectuée, version serveur non confirmée.'});}catch{if(!automatic)set({remoteBuild:remote,message:'Vérification indisponible pour le moment.'});}})();
 try{await checking;}finally{checking=undefined;}
}
export async function applyUpdate(){
 if(applying||!registration)return;
 if(document.querySelector('.overlay,.account-dialog')||document.querySelector('.shell.senior.page-add')){set({message:'Terminez le rendez-vous ou la saisie avant la mise à jour.'});return;}
 const worker=registration.waiting;if(!worker){set({update:false,message:'Aucune mise à jour prête. Vérifiez à nouveau.'});return;}
 applying=true;set({applying:true,message:'Sauvegarde des données avant mise à jour…'});
 try{
  const ok=await flushStorage();let privateOk=true;try{privateOk=await cloudBridge().flush()}catch{privateOk=false}if(!ok||!privateOk){resetApply('Sauvegarde impossible. Mise à jour reportée.');return;}
  if(registration.waiting!==worker&&registration.active!==worker&&worker.state!=='activating'){resetApply('La mise à jour a changé. Vérifiez à nouveau.');return;}
  requestedWorker=worker;applyRequested=true;
  const inspect=()=>{if(requestedWorker!==worker)return;if(worker.state==='redundant'){resetApply('Mise à jour remplacée. Vérifiez à nouveau.');return;}reloadWhenActivated();};
  worker.addEventListener('statechange',inspect);
  applyTimer=window.setTimeout(()=>{if(reloading)return;reloadWhenActivated();if(!reloading)resetApply('Mise à jour non confirmée. Réessayez sans effacer vos données.');},20000);
  if(worker.state==='installed')worker.postMessage({type:'SKIP_WAITING'});
  inspect();
 }catch{resetApply('Mise à jour indisponible. Réessayez.');}
}
export function storageMessage(){return getStorageError();}
export function startPwa(){
 if(started)return;started=true;
 addEventListener('online',()=>{set({online:true});void checkUpdate(true);});addEventListener('offline',()=>set({online:false}));
 addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e as InstallEvent;set({installable:true});});
 addEventListener('appinstalled',()=>{installEvent=undefined;set({installed:true,installable:false});});
 document.addEventListener('visibilitychange',()=>{void syncWake();if(document.visibilityState==='visible'&&navigator.onLine&&registration?.active&&!registration.installing)void checkUpdate(true);});
 window.addEventListener('pageshow',()=>{void syncWake();if(navigator.onLine)void checkUpdate(true)});window.addEventListener('focus',()=>{void syncWake();if(navigator.onLine)void checkUpdate(true)});
 document.addEventListener('pointerdown',()=>{void syncWake();},{passive:true});
 void syncWake();
 // The OS may revoke the lock; retry modestly while the visible senior view needs it.
 window.setInterval(()=>{if(senior&&state.wakeEnabled&&document.visibilityState==='visible'&&!state.wakeActive)void syncWake()},30000);
 if(!('serviceWorker' in navigator)||!import.meta.env.PROD)return;
 window.setInterval(()=>{if(document.visibilityState==='visible'&&navigator.onLine&&registration?.active&&!registration.installing&&!registration.waiting)void checkUpdate(true)},60000);
 navigator.serviceWorker.addEventListener('controllerchange',()=>{set({ready:true,update:false});reloadWhenActivated();});
 const url=new URL('sw.js',document.baseURI);
 const scope=new URL('./',url).href;
 const obtain=async()=>{const existing=await navigator.serviceWorker.getRegistration(scope);if(!navigator.onLine){if(existing)return existing;throw Error('offline')}try{return await navigator.serviceWorker.register(url,{scope,updateViaCache:'none'})}catch(e){if(existing)return existing;throw e}};
 obtain().then(reg=>{
   registration=reg;const inspect=()=>set({update:!!reg.waiting&&!!navigator.serviceWorker.controller,ready:!!navigator.serviceWorker.controller});inspect();
   reg.addEventListener('updatefound',()=>{const worker=reg.installing;worker?.addEventListener('statechange',()=>{if(worker.state==='installed')inspect();});});
   navigator.serviceWorker.ready.then(()=>inspect());if(navigator.onLine&&reg.active&&!reg.installing)void checkUpdate(true);
 }).catch(()=>set({message:'Mode hors connexion indisponible.'}));
}
