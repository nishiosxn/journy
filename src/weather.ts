import type { WeatherPlace } from './types';
import {checkedRelayCoordinates,validRelayReading,type RelayReading} from '../shared/weather-relay.ts';
export type WeatherReading={temperature:number;code:number;at:number;isDay?:boolean};
export function validPlace(x:unknown):x is WeatherPlace{if(!x||typeof x!=='object')return false;const p=x as WeatherPlace;return typeof p.name==='string'&&p.name.length>0&&p.name.length<=160&&Number.isFinite(p.latitude)&&Math.abs(p.latitude)<=90&&Number.isFinite(p.longitude)&&Math.abs(p.longitude)<=180}
let privateMode=false,privateEpoch=0;
type Relay=(latitude:number,longitude:number,signal:AbortSignal)=>Promise<RelayReading>;
let relay:{scope:number;call:Relay}|null=null,relayNextAt=0;
// Registered only by an online authenticated family session on old Android.
export function registerWeatherRelay(call:Relay){
 const entry={scope:privateEpoch,call};relay=entry;
 return ()=>{if(relay===entry)relay=null};
}
const privateRequests=new Set<AbortController>();
const key=(p:WeatherPlace)=> (privateMode?'private:'+privateEpoch+':':'journy-beta-weather:')+p.latitude+':'+p.longitude;
export function weatherScope(){return privateEpoch}
export function setPrivateWeather(active:boolean){privateMode=active;privateEpoch++;relay=null;relayNextAt=0;for(const c of privateRequests)c.abort();privateRequests.clear();for(const k of mem.keys())if(k.startsWith('private:'))mem.delete(k);}
// No browser HTTP-cache, credentials or referrer for private weather/geocoding.
// Abort private requests on workspace close/switch, including response parsing.
const WEATHER_TIMEOUT_MS=10000;
// A bounded promise also covers older fetch implementations that do not settle on abort.
async function weatherJson(url:URL,diagnostic=false,timeoutMs=WEATHER_TIMEOUT_MS){
 const c=new AbortController(),isPrivate=privateMode,epoch=privateEpoch;
 if(isPrivate)privateRequests.add(c);
 let timer:ReturnType<typeof setTimeout>;
 let rejectAbort:(reason:Error)=>void=()=>{};
 const aborted=new Promise<never>((_,reject)=>{rejectAbort=reject});
 const onAbort=()=>rejectAbort(new DOMException('Requête météo interrompue','AbortError'));
 c.signal.addEventListener('abort',onAbort,{once:true});
 timer=setTimeout(()=>c.abort(),timeoutMs);
 try{
  const request=(async()=>{
   const r=await fetch(url,{signal:c.signal,...(isPrivate||diagnostic?{cache:'no-store' as const,credentials:'omit' as const,referrerPolicy:'no-referrer' as const,redirect:'error' as const}:{})});
   if(!r.ok)throw Error('Météo HTTP '+r.status);
   const j=await r.json();
   if(c.signal.aborted||isPrivate&&(epoch!==privateEpoch||!privateMode))throw new DOMException('Requête météo interrompue','AbortError');
   return j;
  })();
  return await Promise.race([request,aborted]);
 }finally{clearTimeout(timer);c.signal.removeEventListener('abort',onAbort);privateRequests.delete(c);}
}
async function forecastJson(url:URL,p:WeatherPlace,isPrivate:boolean,epoch:number){
 const entry=relay,online=typeof navigator==='undefined'||navigator.onLine!==false;
 const eligible=!!entry&&isPrivate&&entry.scope===epoch&&online&&Date.now()>=relayNextAt;
 if(!eligible)return weatherJson(url);
 const started=performance.now();
 try{return await weatherJson(url,false,3000)}catch(error){
  if(!(error instanceof Error)||!['TypeError','AbortError'].includes(error.name)||!privateMode||epoch!==privateEpoch||relay!==entry||(typeof navigator!=='undefined'&&navigator.onLine===false))throw error;
  // Do not multiply attempts on a failing legacy device. The overall 10-second limit stays intact.
  relayNextAt=Date.now()+15*60000;
  const c=new AbortController(),remaining=Math.max(0,WEATHER_TIMEOUT_MS-(performance.now()-started));
  if(remaining<=0)throw error;
  privateRequests.add(c);
  let stop:()=>void=()=>{};
  const interrupted=new Promise<never>((_,reject)=>{stop=()=>reject(new DOMException('Requête météo interrompue','AbortError'));c.signal.addEventListener('abort',stop,{once:true})});
  const timer=setTimeout(()=>c.abort(),remaining);
  try{
   const point=checkedRelayCoordinates(p.latitude,p.longitude);
   const reading=await Promise.race([entry.call(point.latitude,point.longitude,c.signal),interrupted]);
   if(c.signal.aborted||epoch!==privateEpoch||relay!==entry||!privateMode)throw new DOMException('Requête météo interrompue','AbortError');
   if(!validRelayReading(reading))throw Error('Réponse météo invalide');
   return {current:{temperature_2m:reading.temperature,weather_code:reading.code,is_day:reading.isDay===undefined?undefined:reading.isDay?1:0}};
  }finally{clearTimeout(timer);c.signal.removeEventListener('abort',stop);privateRequests.delete(c)}
 }
}
export function weatherFailureCode(error:unknown):string{
 if(typeof navigator!=='undefined'&&navigator.onLine===false)return 'Hors connexion';
 if(error instanceof Error&&/^Météo HTTP [0-9]{3}$/.test(error.message))return error.message;
 if(error instanceof Error&&error.name==='AbortError')return 'Délai dépassé ou requête interrompue';
 if(error instanceof Error&&error.name==='TypeError')return 'Connexion HTTPS impossible (réseau, certificat ou CORS)';
 if(error instanceof Error&&(error.name==='SyntaxError'||error.message==='Réponse météo invalide'))return 'Réponse météo invalide';
 return 'Réponse indisponible';
}
// Explicit diagnostic: fixed fictitious coordinates, no family-location cache or storage.
const probeUrl='https://api.open-meteo.com/v1/forecast?latitude=43&longitude=2&current=temperature_2m%2Cweather_code%2Cis_day';
export const weatherProbeUrl=probeUrl;
export async function probeWeather():Promise<void>{
 const j=await weatherJson(new URL(probeUrl),true);
 if(!Number.isFinite(j.current?.temperature_2m)||!Number.isFinite(j.current?.weather_code))throw Error('Réponse météo invalide');
}

const mem=new Map<string,WeatherReading>(), pending=new Map<string,Promise<WeatherReading>>();
export function cachedWeather(p:WeatherPlace):WeatherReading|null{try{const x=mem.get(key(p))||(!privateMode?JSON.parse(localStorage.getItem(key(p))||'null'):null);return x&&Number.isFinite(x.temperature)&&Number.isFinite(x.code)&&Number.isFinite(x.at)?x:null}catch{return null}}
export async function searchPlaces(name:string):Promise<WeatherPlace[]>{const q=name.trim();if(q.length<2)return [];const url=new URL('https://geocoding-api.open-meteo.com/v1/search');url.search=new URLSearchParams({name:q,count:'6',language:'fr',format:'json'}).toString();const j=await weatherJson(url);return (j.results||[]).map((x:{name:string;admin1?:string;country?:string;latitude:number;longitude:number})=>({name:[x.name,x.admin1,x.country].filter(Boolean).join(', '),latitude:x.latitude,longitude:x.longitude})).filter(validPlace);}
export async function getWeather(p:WeatherPlace):Promise<WeatherReading>{const k=key(p),old=cachedWeather(p),isPrivate=privateMode,epoch=privateEpoch;if(old&&Date.now()>=old.at&&Date.now()-old.at<30*60000)return old;if(pending.has(k))return pending.get(k)!;const job=(async()=>{const url=new URL('https://api.open-meteo.com/v1/forecast');url.search=new URLSearchParams({latitude:String(p.latitude),longitude:String(p.longitude),current:'temperature_2m,weather_code,is_day',timezone:'auto'}).toString();const j=await forecastJson(url,p,isPrivate,epoch),x={temperature:j.current?.temperature_2m,code:j.current?.weather_code,at:Date.now(),isDay:j.current?.is_day===0?false:j.current?.is_day===1?true:undefined};if(!Number.isFinite(x.temperature)||!Number.isFinite(x.code))throw Error('Réponse météo invalide');if(!isPrivate||epoch===privateEpoch&&privateMode)mem.set(k,x);if(!isPrivate)try{localStorage.setItem(k,JSON.stringify(x))}catch{}return x;})();pending.set(k,job);try{return await job;}finally{pending.delete(k);}}
export function weatherLabel(c:number,isDay?:boolean){return c===0?(isDay===false?'Ciel dégagé':'Ensoleillé'):c<=2?'Éclaircies':c===3?'Couvert':c<=48?'Brouillard':c<=67?'Pluie':c<=77?'Neige':c<=82?'Averses':c<=86?'Averses de neige':c<=99?'Orage':'Météo indisponible';}
export function weatherIcon(r:WeatherReading|null){if(!r)return 'not-available';const c=r.code,night=r.isDay===false;return c===0?(night?'clear-night':'clear-day'):c<=2?(night?'partly-cloudy-night':'partly-cloudy-day'):c===3?'overcast':c<=48?'fog':c<=67?'rain':c<=77?'snow':c<=82?'rain':c<=86?'snow':c<=99?'thunderstorms':'not-available'}
