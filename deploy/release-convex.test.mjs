import test from "node:test";
import assert from "node:assert/strict";
import {releaseArgs} from "./release-convex.mjs";
const r={action:"publish-backend",rcSha:"624790f255dfb876023ea2f35863f7abe0ef455f",preflightRun:46769330523,plan:"free",region:"aws-eu-west-1",url:"https://brainy-armadillo-433.eu-west-1.convex.cloud",frontend:"https://journy-v11-rc1-f2p2.onrender.com",blueprint:"exs-dc7kskuq1p3s738btntg",renderSync:"exe-dc7l2sbm8hqs73823tdg",noPaymentMethod:true,billingConfirmed:true,corsConfigured:true,explicitUserAuthorization:true};
const key="prod:brainy-armadillo-433|fixture-not-a-secret";
test("release gate admits only exact authorized request, dry-run precedes live deploy",()=>{const a=releaseArgs(r,key);assert.ok(a.dry.includes("--dry-run"));assert.ok(!a.live.includes("--dry-run"));assert.deepEqual(a.live,a.dry.filter(x=>x!=="--dry-run"))});
test("reject missing or changed authorization, billing, target, region, candidate, render plan, key",()=>{for(const k of Object.keys(r)){assert.throws(()=>releaseArgs({...r,[k]:null},key));const o={...r};delete o[k];assert.throws(()=>releaseArgs(o,key))}assert.throws(()=>releaseArgs({...r,extra:true},key));assert.throws(()=>releaseArgs(r,"preview:fixture|invalid"));assert.throws(()=>releaseArgs(r,"prod:other|fixture"))});
