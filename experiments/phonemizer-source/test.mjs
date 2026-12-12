import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import create from './out/phonemizer.mjs';
const phrases=["Bonjour. Vous avez rendez-vous chez le kinésithérapeute à quinze heures.","Il est bientôt midi et demi. Votre rendez-vous commence dans quinze minutes.","Aujourd’hui, vous avez deux rendez-vous. À neuf heures, la promenade. À quatorze heures trente, les courses.","Lundi 12 décembre, rendez-vous à 14 h 30."];
for(const text of phrases){
 const native=JSON.parse(execFileSync('./out/native',[text],{env:{...process.env,JOURNY_ESPEAK_DATA:new URL('./work/native/espeak-ng-data',import.meta.url).pathname},encoding:'utf8'}));
 const lines=[];const m=await create({print:s=>lines.push(s),printErr:s=>console.error(s)});
 const result=m.callMain([text]);
 assert.equal(result,0);
 const wasm=JSON.parse(lines.at(-1));assert.deepEqual(wasm,native);assert(wasm.length>10&&wasm.every(Number.isSafeInteger));
 console.log('PASS identical native and WASM phoneme IDs',wasm.length);
}
console.log('phonemizer bytes', ['mjs','wasm','data'].reduce((n,e)=>n+fs.statSync('./out/phonemizer.'+e).size,0));
