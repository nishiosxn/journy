import test from "node:test";
import assert from "node:assert/strict";
import {withPhotoTimeout} from "../src/photo-timeout.ts";
test("photo transfer aborts at 30000 ms and not earlier",async t=>{
 t.mock.timers.enable({apis:["setTimeout"]});
 let signal;
 const pending=withPhotoTimeout(s=>{signal=s;return new Promise((resolve,reject)=>s.addEventListener("abort",()=>reject(s.reason),{once:true}))});
 const rejected=assert.rejects(pending,{name:"AbortError"});
 t.mock.timers.tick(29999);
 assert.equal(signal.aborted,false);
 t.mock.timers.tick(1);
 await rejected;
 assert.equal(signal.aborted,true);
});
test("successful or failed transfer clears timeout",async t=>{
 t.mock.timers.enable({apis:["setTimeout"]});
 let signal;
 assert.equal(await withPhotoTimeout(async s=>{signal=s;return "ok"}),"ok");
 t.mock.timers.tick(30000);
 assert.equal(signal.aborted,false);
 await assert.rejects(withPhotoTimeout(async s=>{signal=s;throw Error("fixture")}),/fixture/);
 t.mock.timers.tick(30000);
 assert.equal(signal.aborted,false);
});
