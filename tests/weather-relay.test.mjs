import {test} from 'node:test';
import assert from 'node:assert/strict';
import {getWeather,cachedWeather,registerWeatherRelay,setPrivateWeather} from '../src/weather.ts';
import {legacyWeatherDevice,checkedRelayCoordinates,fetchRelayReading,nextWeatherBudget,WEATHER_RELAY_GLOBAL_DAY,WEATHER_RELAY_FAMILY_DAY} from '../shared/weather-relay.ts';

const place={name:'Fixture',latitude:43.123456,longitude:2.987654};
const direct=()=>new Response(JSON.stringify({current:{temperature_2m:8,weather_code:0,is_day:1}}));
test('only legacy Android Chrome qualifies, city coordinates rounded, daily and window quotas bounded',()=>{
 assert.ok(legacyWeatherDevice('Mozilla/5.0 (Linux; Android 5.1.1; SM-T533) Chrome/95.0.4638.74 Safari/537.36'));
 assert.ok(!legacyWeatherDevice('Android 8.0 Chrome/95.0.0.0'));
 assert.ok(!legacyWeatherDevice('Android 5.1.1 Chrome/105.0.0.0'));
 assert.ok(!legacyWeatherDevice('iPhone OS 15 Safari'));
 assert.deepEqual(checkedRelayCoordinates(place.latitude,place.longitude),{latitude:43.1,longitude:3});
 assert.throws(()=>checkedRelayCoordinates(91,0),/INVALID_COORDINATES/);
 const day=86400000*30000;
 let row=null;
 for(let i=0;i<WEATHER_RELAY_FAMILY_DAY;i++)row=nextWeatherBudget(row,day+i*900000,4,WEATHER_RELAY_FAMILY_DAY);
 assert.equal(nextWeatherBudget(row,day+60*900000,4,WEATHER_RELAY_FAMILY_DAY),null);
 assert.ok(nextWeatherBudget(row,day+86400000,4,WEATHER_RELAY_FAMILY_DAY));
 assert.equal(WEATHER_RELAY_GLOBAL_DAY,200);
 row=null;for(let i=0;i<4;i++)row=nextWeatherBudget(row,day,4,60);
 assert.equal(nextWeatherBudget(row,day,4,60),null);
});
test('legacy transport failure invokes scoped relay once; direct success never invokes it',async()=>{
 const original=globalThis.fetch;
 setPrivateWeather(true);
 try{
  let calls=0;
  registerWeatherRelay(async(lat,lon,signal)=>{calls++;assert.deepEqual([lat,lon],[43.1,3]);assert.equal(signal.aborted,false);return {temperature:12,code:3,isDay:true}});
  globalThis.fetch=async()=>{throw new TypeError('TLS')};
  assert.equal((await getWeather(place)).temperature,12);
  assert.equal((await getWeather(place)).temperature,12);
  assert.equal(calls,1);
  setPrivateWeather(true);
  registerWeatherRelay(async()=>{calls++;return {temperature:12,code:3}});
  globalThis.fetch=async()=>direct();
  assert.equal((await getWeather(place)).temperature,8);
  assert.equal(calls,1);
 }finally{setPrivateWeather(false);globalThis.fetch=original}
});
test('no fallback for HTTP failure, outside a family, or after a failed fallback cooldown',async()=>{
 const original=globalThis.fetch;
 setPrivateWeather(true);
 try{
  let calls=0;
  registerWeatherRelay(async()=>{calls++;throw Error('disabled')});
  globalThis.fetch=async()=>new Response('',{status:429});
  await assert.rejects(getWeather(place),/HTTP 429/);assert.equal(calls,0);
  globalThis.fetch=async()=>{throw new TypeError('TLS')};
  await assert.rejects(getWeather(place),/disabled/);
  await assert.rejects(getWeather(place),TypeError);assert.equal(calls,1);
  setPrivateWeather(false);
  await assert.rejects(getWeather(place),TypeError);assert.equal(calls,1);
 }finally{setPrivateWeather(false);globalThis.fetch=original}
});
test('family switch aborts fallback and prevents late result from entering any cache',async()=>{
 const original=globalThis.fetch;
 setPrivateWeather(true);
 try{
  globalThis.fetch=async()=>{throw new TypeError('TLS')};
  let entered,finish;const ready=new Promise(r=>entered=r);
  registerWeatherRelay(async()=>{entered();return await new Promise(r=>finish=r)});
  const job=getWeather(place);const denied=assert.rejects(job,{name:'AbortError'});
  await ready;setPrivateWeather(true);await denied;finish({temperature:12,code:3});
  assert.equal(cachedWeather(place),null);
 }finally{setPrivateWeather(false);globalThis.fetch=original}
});
test('relay upstream uses fixed HTTPS, rounded coordinates, bounded valid response and rejects redirects/errors',async()=>{
 const original=globalThis.fetch;
 try{
  globalThis.fetch=async(u,opts)=>{
   assert.equal(u.origin,'https://api.open-meteo.com');assert.equal(u.pathname,'/v1/forecast');
   assert.equal(u.searchParams.get('latitude'),'43.1');assert.equal(u.searchParams.get('longitude'),'3');
   assert.equal(opts.redirect,'error');return direct();
  };
  assert.deepEqual(await fetchRelayReading(place.latitude,place.longitude),{temperature:8,code:0,isDay:true});
  globalThis.fetch=async()=>new Response('x'.repeat(17000));
  await assert.rejects(fetchRelayReading(43,2),/WEATHER_PROVIDER_UNAVAILABLE/);
  globalThis.fetch=async()=>new Response('',{status:503});
  await assert.rejects(fetchRelayReading(43,2),/WEATHER_PROVIDER_UNAVAILABLE/);
 }finally{globalThis.fetch=original}
});
