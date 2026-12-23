import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cloneData} from '../src/clone-data.ts';
test('legacy clone preserves optional values, sparse arrays, aliases and isolation',()=>{
 const descriptor=Object.getOwnPropertyDescriptor(globalThis,'structuredClone');
 Object.defineProperty(globalThis,'structuredClone',{value:undefined,configurable:true});
 try {
  const shared={optional:undefined,number:-0};
  const source={shared,alias:shared,array:[,undefined,shared]};
  const copy=cloneData(source);
  assert.deepEqual(copy,source);
  assert.notEqual(copy.shared,shared);
  assert.equal(copy.shared,copy.alias);
  assert.equal(copy.array[2],copy.shared);
  assert.equal(0 in copy.array,false);
  assert.equal(Object.hasOwn(copy.shared,'optional'),true);
  assert.equal(cloneData(undefined),undefined);
  assert.throws(()=>cloneData(new Date()),{name:'DataCloneError'});
 } finally {if(descriptor)Object.defineProperty(globalThis,'structuredClone',descriptor);else delete globalThis.structuredClone;}
});
