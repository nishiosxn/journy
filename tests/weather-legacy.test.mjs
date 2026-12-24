import {test} from 'node:test';
import assert from 'node:assert/strict';
import {getWeather,cachedWeather,setPrivateWeather,probeWeather,weatherFailureCode} from '../src/weather.ts';

const place={name:'Fictive',latitude:44,longitude:3};

test('legacy fetch that ignores abort still settles at the ten-second deadline',async t=>{
 const original=globalThis.fetch;
 setPrivateWeather(true);
 t.mock.timers.enable({apis:['setTimeout']});
 try{
  let signal;
  globalThis.fetch=async(_,options)=>{signal=options.signal;return new Promise(()=>{})};
  const result=getWeather(place);
  const rejected=assert.rejects(result,{name:'AbortError'});
  t.mock.timers.tick(10000);
  await rejected;
  assert.equal(signal.aborted,true);
  assert.equal(cachedWeather(place),null);
 }finally{setPrivateWeather(false);globalThis.fetch=original;t.mock.timers.reset()}
});

test('legacy response parsing is bounded and family closure cancels immediately',async()=>{
 const original=globalThis.fetch;
 setPrivateWeather(true);
 try{
  let entered;
  const parsing=new Promise(resolve=>entered=resolve);
  globalThis.fetch=async()=>({ok:true,json(){entered();return new Promise(()=>{})}});
  const job=getWeather(place);
  const rejection=assert.rejects(job,{name:'AbortError'});
  await parsing;
  setPrivateWeather(true);
  await rejection;
  assert.equal(cachedWeather(place),null);
 }finally{setPrivateWeather(false);globalThis.fetch=original}
});

test('diagnostic uses a fixed HTTPS probe, no private location, credentials or cache',async()=>{
 const original=globalThis.fetch;
 try{
  globalThis.fetch=async(url,options)=>{
   assert.equal(url.protocol,'https:');
   assert.equal(url.hostname,'api.open-meteo.com');
   assert.equal(url.searchParams.get('latitude'),'43');
   assert.equal(url.searchParams.get('longitude'),'2');
   assert.equal(options.cache,'no-store');
   assert.equal(options.credentials,'omit');
   assert.equal(options.referrerPolicy,'no-referrer');
   assert.equal(options.redirect,'error');
   return new Response(JSON.stringify({current:{temperature_2m:12,weather_code:3}}));
  };
  await probeWeather();
  globalThis.fetch=async()=>new Response('not json');
  await assert.rejects(probeWeather(),error=>weatherFailureCode(error)==='Réponse météo invalide');
  assert.equal(weatherFailureCode(new TypeError('secret coordinates 44,3')),'Connexion HTTPS impossible (réseau, certificat ou CORS)');
  assert.equal(weatherFailureCode(new Error('Météo HTTP 429')),'Météo HTTP 429');
 }finally{globalThis.fetch=original}
});
