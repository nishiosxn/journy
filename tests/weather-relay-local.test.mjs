import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {ConvexHttpClient} from 'convex/browser';
import {anyApi as api} from 'convex/server';
assert.match(readFileSync('.env.local','utf8'),/^(?:VITE_)?CONVEX_URL=http:\/\/127\.0\.0\.1:3210\/?\s*$/m);
assert.ok(!process.env.CONVEX_DEPLOY_KEY&&!process.env.CONVEX_DEPLOYMENT);
const client=()=>new ConvexHttpClient('http://127.0.0.1:3210');
async function user(prefix){
 const username=prefix+'_'+randomBytes(4).toString('hex'),password='Fixture-only-'+randomBytes(16).toString('hex'),c=client();
 const r=await c.mutation(api.auth.signUpWithUsernamePassword,{username,password,standalone:true});
 assert.equal(r.status,'complete');c.setAuth(r.tokens.accessToken);return {c,username,password,id:String(r.tokens.userId)};
}
async function createSpace(owner,title){
 return owner.c.mutation(api.family.createSpace,{name:title,code:'QZ'+randomBytes(3).toString('hex')});
}
async function seniorFor(owner,family){
 const username='weather_senior_'+randomBytes(4).toString('hex'),password='Fixture-only-'+randomBytes(16).toString('hex');
 const created=await owner.c.mutation(api.auth.createProche,{family,username,password,firstName:'Senior fictif',lastName:'',role:'senior'});
 assert.equal(created.ok,true);
 const c=client(),r=await c.mutation(api.auth.signInWithUsernamePassword,{username,password});
 assert.equal(r.status,'complete');c.setAuth(r.tokens.accessToken);return {c,username,password};
}
const owner=await user('weather_owner'),outsider=await user('weather_outsider'),family=await createSpace(owner,'Météo fictive');
const senior=await seniorFor(owner,family);
const input={family,latitude:43.1,longitude:3};
const call=c=>c.action(api.weather.forecast,input);
await assert.rejects(call(client()),/AUTH_REQUIRED/);
await assert.rejects(call(outsider.c),/ACCESS_DENIED/);
await assert.rejects(owner.c.action(api.weather.forecast,{...input,latitude:91}),/INVALID_COORDINATES/);
const before=await owner.c.query(api.family.accessState,{family});
assert.deepEqual(await call(senior.c),{temperature:12,code:3,isDay:true});
for(let i=0;i<3;i++)assert.equal((await call(owner.c)).temperature,12);
await assert.rejects(call(senior.c),/WEATHER_RELAY_LIMIT/);
assert.deepEqual(await owner.c.query(api.family.accessState,{family}),before);
console.log('PASS isolated backend: authenticated Senior and owner, unauthorized and outside-family denied, rate cap, family revision unchanged');

const browserFamily=await createSpace(owner,'Météo navigateur fictive');
const browserSenior=await seniorFor(owner,browserFamily);
const changes=[{kind:'pref',key:'weather',base:0,payload:'true'},{kind:'pref',key:'weatherPlace',base:0,payload:JSON.stringify({name:'Ville fictive',latitude:43.123,longitude:2.987})}];
assert.ok((await owner.c.mutation(api.family.commit,{family:browserFamily,operation:randomUUID(),calendarProtocol:4,changes})).ok);
writeFileSync(process.env.JOURNY_WEATHER_TEST_FIXTURE,JSON.stringify({username:browserSenior.username,password:browserSenior.password}),{mode:0o600});
console.log('PASS independent disposable browser fixture prepared');
