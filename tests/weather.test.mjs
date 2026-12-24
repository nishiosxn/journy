import {test} from 'node:test';
import assert from 'node:assert/strict';
import {getWeather,cachedWeather,setPrivateWeather} from '../src/weather.ts';

test('private weather: valid response, HTTP failure and network interruption',async()=>{
 const original=globalThis.fetch;
 const place={name:'Fixture',latitude:43,longitude:2};
 try{
  setPrivateWeather(true);
  globalThis.fetch=async(url,options)=>{
   assert.equal(url.hostname,'api.open-meteo.com');
   assert.equal(options.credentials,'omit');
   assert.equal(options.cache,'no-store');
   assert.equal(options.referrerPolicy,'no-referrer');
   return new Response(JSON.stringify({current:{temperature_2m:12,weather_code:3,is_day:1}}));
  };
  const reading=await getWeather(place);
  assert.equal(reading.temperature,12);
  assert.equal(reading.code,3);
  assert.equal(reading.isDay,true);
  assert.deepEqual(cachedWeather(place),reading);
  setPrivateWeather(true);
  assert.equal(cachedWeather(place),null);
  globalThis.fetch=async()=>new Response('',{status:503});
  await assert.rejects(getWeather(place),{message:'Météo HTTP 503'});
  assert.equal(cachedWeather(place),null);
  globalThis.fetch=async()=>{throw new TypeError('Network interrupted')};
  await assert.rejects(getWeather(place),TypeError);
  assert.equal(cachedWeather(place),null);
  globalThis.fetch=async()=>new Response(JSON.stringify({current:{temperature_2m:15,weather_code:0}}));
  assert.equal((await getWeather(place)).temperature,15);
 }finally{setPrivateWeather(false);globalThis.fetch=original}
});
