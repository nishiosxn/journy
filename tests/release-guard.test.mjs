import test from 'node:test';
import assert from 'node:assert/strict';
import {sha,backendChanged,renderHook,convexKey} from '../deploy/release-guard.mjs';
const a='a'.repeat(40);
test('strict revision and backend classification',()=>{assert.equal(sha(a),a);for(const x of ['main','bad','a'.repeat(39)])assert.throws(()=>sha(x));assert.ok(backendChanged(['shared/a.ts']));assert.ok(backendChanged(['package-lock.json']));assert.ok(!backendChanged(['src/view.tsx','docs/RELEASE_WORKFLOW.md']))});
test('exact Render target and secret boundary',()=>{const base='https://api.render.com/deploy/srv-dc7lt6ei0phs73dgd5ag?key=fixture';const url=renderHook(base,a);assert.equal(url.searchParams.get('ref'),a);for(const x of [base+'&ref=main',base+'&key=other',base.replace('api.render.com','example.org'),base.replace('srv-dc7lt6ei0phs73dgd5ag','srv-other'),base.replace('https','http'),base+'#hash'])assert.throws(()=>renderHook(x,a))});
test('only exact Ireland deployment key accepted',()=>{assert.equal(convexKey('prod:brainy-armadillo-433|fixture'),'prod:brainy-armadillo-433|fixture');for(const x of ['dev:brainy-armadillo-433|fixture','prod:other|fixture','preview:fixture','prod:brainy-armadillo-433|','prod:brainy-armadillo-433|abc def'])assert.throws(()=>convexKey(x))});
