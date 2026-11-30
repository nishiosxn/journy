import { flushStorage, getStorageError } from './storage';
type InstallEvent=Event & {prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>};
type Wake= {released:boolean;release:()=>Promise<void>;addEventListener:(name:string,fn:()=>void)=>void};
type PwaState={online:boolean;ready:boolean;update:boolean;installable:boolean;installed:boolean;wakeSupported:boolean;wakeEnabled:boolean;wakeActive:boolean;message:string};
const readWake=()=>{try{return localStorage.getItem('journy-beta-wake')!=='off'}catch{return true}};
let state:PwaState={online:navigator.onLine,ready:false,update:false,installable:false,installed:matchMedia('(display-mode: standalone)').matches||!!(navigator as Navigator & {standalone?:boolean}).standalone,wakeSupported:'wakeLock' in navigator,wakeEnabled:readWake(),wakeActive:false,message:''};
const listeners=new Set<()=>void>();const set=(patch:Partial<PwaState>)=>{state={...state,...patch};listeners.forEach(fn=>fn());};
export const subscribe=(fn:()=>void)=>{listeners.add(fn);return()=>{listeners.delete(fn)}};
export const snapshot=()=>state;
let registration:ServiceWorkerRegistration|undefined,installEvent:InstallEvent|undefined,wake:Wake|undefined,senior=true,requesting=false,applyRequested=false,started=false;
async function syncWake(){
  const wanted=senior&&state.wakeEnabled&&state.wakeSupported&&document.visibilityState==='visible';
  if(!wanted){if(wake&&!wake.released)await wake.release().catch(()=>{});wake=undefined;set({wakeActive:false});return;}
  if(requesting||(wake&&!wake.released))return;requesting=true;
  try{const api=(navigator as unknown as {wakeLock:{request:(kind:string)=>Promise<Wake>}}).wakeLock;const acquired=await api.request('screen');if(!senior||!state.wakeEnabled||document.visibilityState!=='visible'){await acquired.release();return;}wake=acquired;set({wakeActive:true});acquired.addEventListener('release',()=>{if(wake===acquired){wake=undefined;set({wakeActive:false});}});}catch{set({wakeActive:false});}finally{requesting=false;}
}
export function setSeniorMode(value:boolean){if(senior!==value){senior=value;void syncWake();}}
export function setWakeEnabled(value:boolean){try{localStorage.setItem('journy-beta-wake',value?'on':'off');}catch{}set({wakeEnabled:value});void syncWake();}
export async function installApp(){if(!installEvent){set({message:'Utilisez le menu du navigateur : Ajouter à l’écran d’accueil.'});return;}try{await installEvent.prompt();await installEvent.userChoice;}catch{}finally{installEvent=undefined;set({installable:false});}}
export async function checkUpdate(){if(!navigator.onLine){set({message:'Vérification indisponible hors connexion.'});return;}try{await registration?.update();set({message:registration?.waiting?'Une mise à jour est prête.':'Vérification terminée.'});}catch{set({message:'Vérification indisponible hors connexion.'});}}
export async function applyUpdate(){if(!registration?.waiting)return;const ok=await flushStorage();if(!ok){set({message:'Sauvegarde impossible. Mise à jour reportée.'});return;}applyRequested=true;registration.waiting.postMessage({type:'SKIP_WAITING'});}
export function storageMessage(){return getStorageError();}
export function startPwa(){
 if(started)return;started=true;
 addEventListener('online',()=>{set({online:true});void checkUpdate();});addEventListener('offline',()=>set({online:false}));
 addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e as InstallEvent;set({installable:true});});
 addEventListener('appinstalled',()=>{installEvent=undefined;set({installed:true,installable:false});});
 document.addEventListener('visibilitychange',()=>{void syncWake();if(document.visibilityState==='visible'&&navigator.onLine&&registration?.active&&!registration.installing)void checkUpdate();});
 document.addEventListener('pointerdown',()=>{void syncWake();},{passive:true});
 void syncWake();
 if(!('serviceWorker' in navigator)||!import.meta.env.PROD)return;
 navigator.serviceWorker.addEventListener('controllerchange',()=>{set({ready:true,update:false});if(applyRequested)location.reload();});
 const url=new URL('sw.js',document.baseURI);
 const scope=new URL('./',url).href;
 const obtain=async()=>{const existing=await navigator.serviceWorker.getRegistration(scope);if(existing&&existing.scope===scope&&(existing.active||existing.installing||existing.waiting))return existing;if(!navigator.onLine)throw Error('offline');return navigator.serviceWorker.register(url,{scope,updateViaCache:'none'});};
 obtain().then(reg=>{
   registration=reg;const inspect=()=>set({update:!!reg.waiting&&!!navigator.serviceWorker.controller,ready:!!navigator.serviceWorker.controller});inspect();
   reg.addEventListener('updatefound',()=>{const worker=reg.installing;worker?.addEventListener('statechange',()=>{if(worker.state==='installed')inspect();});});
   navigator.serviceWorker.ready.then(()=>inspect());if(navigator.onLine&&reg.active&&!reg.installing)void checkUpdate();
 }).catch(()=>set({message:'Mode hors connexion indisponible.'}));
}
