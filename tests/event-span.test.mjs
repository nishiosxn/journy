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

import {acceptsCalendarProtocol,calendarWritesReady,CALENDAR_OFFLINE_DRAIN_MS} from '../shared/calendar-protocol.ts';
test('old protocol drain, rollback and explicit activation',()=>{
 const since=1700000000000,f={calendarV2Since:since},end=since+CALENDAR_OFFLINE_DRAIN_MS;
 assert.equal(acceptsCalendarProtocol({},undefined),true);
 assert.equal(acceptsCalendarProtocol({},2),true);
 assert.equal(acceptsCalendarProtocol(f,undefined),false);
 assert.equal(acceptsCalendarProtocol(f,2),true);
 assert.equal(acceptsCalendarProtocol(f,3),true);
 assert.equal(acceptsCalendarProtocol({...f,birthdayV3Since:since},2),false);
 assert.equal(acceptsCalendarProtocol({...f,birthdayV3Since:since},3),true);
 assert.equal(acceptsCalendarProtocol(f,4),true);
 assert.equal(acceptsCalendarProtocol(f,5),false);
 assert.equal(acceptsCalendarProtocol({calendarV2Used:true},undefined),false);
 assert.equal(calendarWritesReady({},2,end,true),false);
 assert.equal(calendarWritesReady(f,undefined,end,true),false);
 assert.equal(calendarWritesReady(f,2,end-1,true),false);
 assert.equal(calendarWritesReady(f,2,end,false),false);
 assert.equal(calendarWritesReady(f,2,end,true),true);
 assert.equal(calendarWritesReady(f,3,end,true),true);
 assert.equal(calendarWritesReady({...f,birthdayV3Since:since},2,end,true),false);
 assert.equal(calendarWritesReady(f,2,since,true,true),true);
});

import {lastEventDay,eventDayTime} from '../shared/event-span.ts';
test('last visible day follows civil calendar and midnight exclusion',()=>{
 const e={date:'2027-01-04',time:'10:00',duration:3*1440+120};
 assert.equal(eventDayTime(e,'2027-01-04'),'10h00');assert.equal(eventDayTime(e,'2027-01-05'),'En cours');assert.equal(eventDayTime(e,'2027-01-07'),'Dernier jour');assert.equal(lastEventDay(e,'2027-01-08'),false);
 const a={date:'2027-03-27',time:'00:00',duration:4*1440,allDay:true};assert.equal(lastEventDay(a,'2027-03-30'),true);assert.equal(lastEventDay(a,'2027-03-31'),false);
 assert.equal(lastEventDay({...a,duration:1440},a.date),false);assert.equal(lastEventDay({date:'2027-01-04',time:'22:00',duration:120},'2027-01-05'),false);
});
