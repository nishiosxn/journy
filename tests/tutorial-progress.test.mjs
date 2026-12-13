import test from 'node:test';
import assert from 'node:assert/strict';
import {tutorialKey,readTutorial,saveTutorial} from '../src/tutorial-progress.ts';
const store=new Map();
globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
test('member and family scopes do not overlap; invalid data is ignored',()=>{
 const a=tutorialKey('family-a','member-a'),b=tutorialKey('family-a','member-b'),c=tutorialKey('family-b','member-a');
 assert.equal(new Set([a,b,c]).size,3);
 assert.equal(readTutorial(a).status,'new');
 saveTutorial(a,{status:'running',step:'message',seen:['overview']});
 assert.equal(readTutorial(a).step,'message');assert.equal(readTutorial(b).status,'new');assert.equal(readTutorial(c).status,'new');
 store.set(b,'broken');assert.equal(readTutorial(b).status,'new');
});
