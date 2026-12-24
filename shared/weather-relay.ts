/** Only old Android clients need an authenticated HTTPS relay. No UA is sent to the server. */
export function legacyWeatherDevice(ua:string):boolean{
 const android=/\bAndroid (\d+)(?:\.(\d+))?/.exec(ua),chrome=/\bChrome\/(\d+)/.exec(ua);
 return !!android&&!!chrome&&(Number(android[1])<7||(Number(android[1])===7&&Number(android[2]||0)<1))&&Number(chrome[1])<105;
}
export type RelayReading={temperature:number;code:number;isDay?:boolean};
export const WEATHER_RELAY_GLOBAL_DAY=200,WEATHER_RELAY_FAMILY_DAY=60;
export const WEATHER_RELAY_GLOBAL_WINDOW=20,WEATHER_RELAY_FAMILY_WINDOW=4;
type Budget={window:number;day:number;attempts:number;dayAttempts:number};
export function nextWeatherBudget(old:Budget|null,now:number,windowLimit:number,dayLimit:number):Budget|null{
 const window=Math.floor(now/900000),day=Math.floor(now/86400000);
 const attempts=old?.window===window?old.attempts:0,dayAttempts=old?.day===day?old.dayAttempts:0;
 if(attempts>=windowLimit||dayAttempts>=dayLimit)return null;
 return {window,day,attempts:attempts+1,dayAttempts:dayAttempts+1};
}
export function checkedRelayCoordinates(latitude:number,longitude:number){
 if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180)throw Error('WEATHER_INVALID_COORDINATES');
 // City-level accuracy; no precise address or family identity reaches the provider.
 return {latitude:Math.round(latitude*10)/10,longitude:Math.round(longitude*10)/10};
}
export function validRelayReading(x:unknown):x is RelayReading{
 if(!x||typeof x!=='object')return false;
 const r=x as RelayReading;
 return Number.isFinite(r.temperature)&&r.temperature>=-100&&r.temperature<=100&&Number.isInteger(r.code)&&r.code>=0&&r.code<=99&&(r.isDay===undefined||typeof r.isDay==='boolean');
}
export async function fetchRelayReading(latitude:number,longitude:number):Promise<RelayReading>{
 const p=checkedRelayCoordinates(latitude,longitude),u=new URL('https://api.open-meteo.com/v1/forecast');
 u.search=new URLSearchParams({latitude:String(p.latitude),longitude:String(p.longitude),current:'temperature_2m,weather_code,is_day',timezone:'auto'}).toString();
 const c=new AbortController(),timer=setTimeout(()=>c.abort(),5000);
 try{
  const response=await fetch(u,{signal:c.signal,redirect:'error'});
  if(!response.ok)throw Error('WEATHER_PROVIDER_UNAVAILABLE');
  // Fixed provider, bounded response. Abort also bounds reading the body.
  const reader=response.body?.getReader();
  if(!reader)throw Error('WEATHER_PROVIDER_UNAVAILABLE');
  let size=0;const chunks:Uint8Array[]=[];
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>16384){await reader.cancel();throw Error('WEATHER_PROVIDER_UNAVAILABLE')}chunks.push(value)}}finally{reader.releaseLock()}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}
  const j=JSON.parse(new TextDecoder().decode(bytes)),reading:RelayReading={temperature:j.current?.temperature_2m,code:j.current?.weather_code,...(j.current?.is_day===0?{isDay:false}:j.current?.is_day===1?{isDay:true}:{})};
  if(!validRelayReading(reading))throw Error('WEATHER_PROVIDER_UNAVAILABLE');
  return reading;
 }catch{throw Error('WEATHER_PROVIDER_UNAVAILABLE')}finally{clearTimeout(timer)}
}
