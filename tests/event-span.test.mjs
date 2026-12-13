import test from 'node:test';
import assert from 'node:assert/strict';
import {durationParts,daySegment,occursOn,endParts,validDuration,MAX_EVENT_MINUTES,allowCalendarRecord,extendedEventRecord} from '../shared/event-span.ts';
import {validRecord} from '../shared/sync-validation.ts';
test('normalization and calendar days',()=>{
 assert.deepEqual(durationParts(120),{days:0,hours:2,minutes:0});assert.deepEqual(durationParts(240),{days:0,hours:4,minutes:0});assert.deepEqual(durationParts(26*60),{days:1,hours:2,minutes:0});
 const e={date:'2027-01-04',time:'16:00',duration:3*1440+6*60};
 assert.deepEqual(endParts(e),{date:'2027-01-07',time:'22:00'});
 assert.equal(daySegment(e,'2027-01-05').carry,true);assert.equal(daySegment(e,'2027-01-07').end,1320);assert.equal(occursOn(e,'2027-01-08'),false);
 assert.equal(occursOn({...e,duration:480},'2027-01-05'),false);
 const a={date:'2027-03-27',time:'00:00',duration:3*1440,allDay:true};
 assert.equal(occursOn(a,'2027-03-29'),true);assert.equal(occursOn(a,'2027-03-30'),false);
 assert.equal(validDuration(MAX_EVENT_MINUTES+1),false);
 const rec={...a,id:'test',title:'Absence fictive',author:'Fixture',cat:'Famille',reminder:false};
 assert.equal(validRecord('event','test',JSON.stringify(rec)),true);
 assert.equal(validRecord('event','test',JSON.stringify({...rec,reminder:true})),false);
});

test('transition accepts legacy writes and fails closed for extended payloads',()=>{
 assert.equal(allowCalendarRecord({duration:1440},false),true);
 assert.equal(allowCalendarRecord({duration:1441},false),false);
 assert.equal(allowCalendarRecord({allDay:false,duration:60},false),false);
 assert.equal(allowCalendarRecord({allDay:true,duration:5760},true),true);
 assert.equal(extendedEventRecord(undefined),false);
});
