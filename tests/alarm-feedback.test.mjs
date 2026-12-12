import test from 'node:test';
import assert from 'node:assert/strict';
const store=new Map(),notes=[],intervals=[];
globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
class AudioFake{state='running';currentTime=0;destination={};resume(){return Promise.resolve()}createOscillator(){const n={frequency:{value:0},connect(){},disconnect(){},start(at){notes.push({hz:this.frequency.value,at})},stop(){}};return n}createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){}}}}
globalThis.window={AudioContext:AudioFake,setInterval:(fn,ms)=>{intervals.push(ms);return 1},clearInterval(){}};
const a=await import('../src/alarm.ts');
test('three reinforced patterns, lower fundamentals, shorter repeat, gentle originals retained',async()=>{
 for(const tone of ['chime','bell','soft']){notes.length=0;assert.equal(await a.previewReminderAlarm(tone,80),true);assert.ok(notes.length>=3);assert.ok(notes.every(n=>n.hz>=349&&n.hz<=555));assert.ok(notes.at(-1).at<1.1)}
 a.startReminderAlarm('bell',80);assert.equal(intervals.at(-1),1700);a.stopReminderAlarm();
 a.setGentleAlarm(true);notes.length=0;await a.previewReminderAlarm('chime',80);assert.equal(notes[0].hz,659.25);a.startReminderAlarm('chime',80);assert.equal(intervals.at(-1),2500);a.stopReminderAlarm();
});
