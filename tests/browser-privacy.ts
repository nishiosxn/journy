import {cachedWeather,getWeather,searchPlaces,setPrivateWeather} from "../src/weather";
import {setPrivateVoice,speakVoice,stopVoice} from "../src/voice";
import {naturalChoice,setNaturalChoice} from "../src/natural-voice";
import {requireLocalDictation} from "../src/private-dictation";
import type {JournyData} from "../src/types";
const assert=(x:unknown,msg:string)=>{if(!x)throw Error(msg)};
export async function privacyChecks(prefs:JournyData["prefs"]){
 const place={name:"Fictional town",latitude:47.1234,longitude:8.4321};
 const localKey="journy-beta-weather:"+place.latitude+":"+place.longitude;
 const before=localStorage.getItem(localKey),fetchBefore=window.fetch;
 const requests:{url:string;init?:RequestInit}[]=[];let pending:Promise<WeatherReadingFake>|undefined,finish:((x:WeatherReadingFake)=>void)|undefined;
 type WeatherReadingFake={current:{temperature_2m:number;weather_code:number;is_day:number}};
 const fake={current:{temperature_2m:18,weather_code:0,is_day:1}};
 try{
  localStorage.setItem(localKey,JSON.stringify({temperature:99,code:0,at:Date.now()}));
  window.fetch=(async(input:RequestInfo|URL,init?:RequestInit)=>{requests.push({url:String(input),init});if(String(input).includes("geocoding"))return new Response(JSON.stringify({results:[]}));const x=pending?await pending:fake;return new Response(JSON.stringify(x),{status:200})}) as typeof fetch;
  setPrivateWeather(true);assert(cachedWeather(place)===null,"private cache must not read legacy storage");
  assert((await getWeather(place)).temperature===18,"weather fixture");
  await getWeather(place);assert(requests.length===1,"private weather should reuse memory");
  await searchPlaces("Fictional town");assert(requests.length===2,"geocoding fixture");
  for(const r of requests){assert(r.init?.cache==="no-store"&&r.init.credentials==="omit"&&r.init.referrerPolicy==="no-referrer"&&r.init.redirect==="error","private request policy");assert(!r.init?.headers&&!r.init?.body,"no family data or auth forwarded")}
  assert(JSON.parse(localStorage.getItem(localKey)!).temperature===99,"private weather must not write legacy storage");
  setPrivateWeather(false);setPrivateWeather(true);assert(cachedWeather(place)===null,"private memory must clear on lock/reopen");
  pending=new Promise(ok=>{finish=ok});const late=getWeather(place).then(()=>false,()=>true);await Promise.resolve();const last=requests.at(-1)!;setPrivateWeather(false);assert(last.init?.signal?.aborted,"private request must abort on close");finish!(fake);assert(await late,"late response must be rejected");pending=undefined;
  assert(cachedWeather(place)?.temperature===99,"original cache intact");
 }finally{setPrivateWeather(false);window.fetch=fetchBefore;if(before===null)localStorage.removeItem(localKey);else localStorage.setItem(localKey,before)}
 const oldChoice=naturalChoice(),synthDescriptor=Object.getOwnPropertyDescriptor(window,"speechSynthesis"),utterDescriptor=Object.getOwnPropertyDescriptor(window,"SpeechSynthesisUtterance");
 let spoken:string[]=[],voices:any[]=[],errors=0;
 const remote={name:"Remote French",lang:"fr-FR",localService:false,voiceURI:"remote"},local={name:"Local French",lang:"fr-FR",localService:true,voiceURI:"local"};
 try{
  setNaturalChoice("system");
  Object.defineProperty(window,"SpeechSynthesisUtterance",{configurable:true,value:class{voice:any;lang="";onstart?:()=>void;onend?:()=>void;constructor(public text:string){}}});
  Object.defineProperty(window,"speechSynthesis",{configurable:true,value:{getVoices:()=>voices,cancel:()=>{},speak:(u:any)=>{spoken.push(u.voice?.voiceURI??"implicit-default");u.onstart?.();u.onend?.()}}});
  setPrivateVoice(true);voices=[remote];speakVoice("Fictional secret appointment",prefs,()=>{},()=>{errors++});assert(errors===1&&spoken.length===0,"remote-only voice must fail closed");
  voices=[remote,local];speakVoice("Fictional secret appointment",{...prefs,voiceURI:"remote"},()=>{},()=>{errors++});assert(spoken.join(",")==="local"&&errors===1,"private voice must choose local French only");
  assert(!requireLocalDictation({}),"unsupported dictation must fail closed");assert(!requireLocalDictation(Object.freeze({processLocally:false})),"read-only property must fail closed");const recognition={processLocally:false};assert(requireLocalDictation(recognition)&&recognition.processLocally,"local dictation flag");
 }finally{stopVoice();setPrivateVoice(false);if(synthDescriptor)Object.defineProperty(window,"speechSynthesis",synthDescriptor);else delete (window as any).speechSynthesis;if(utterDescriptor)Object.defineProperty(window,"SpeechSynthesisUtterance",utterDescriptor);else delete (window as any).SpeechSynthesisUtterance;setNaturalChoice(oldChoice)}
 return {weather:true,voice:true,dictation:true};
}
