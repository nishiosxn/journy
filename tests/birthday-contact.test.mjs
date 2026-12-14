import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validPhone,phoneHref} from '../shared/birthday-contact.ts';
import {validRecord} from '../shared/sync-validation.ts';
import {birthdayWritesReady,acceptsCalendarProtocol,CALENDAR_OFFLINE_DRAIN_MS} from '../shared/calendar-protocol.ts';
import {birthdayDue} from '../src/birthdays.ts';
test('phone and backward compatible birthday validation',()=>{
 const b={id:'fixture',name:'Fictional',date:'1950-01-01'};
 assert.ok(validRecord('birthday',b.id,JSON.stringify(b)));
 assert.ok(validRecord('birthday',b.id,JSON.stringify({...b,lastName:'Example',phone:'+33 0 00 00 00 00'})));
 assert.equal(validPhone('javascript:alert(1)'),false);
 assert.equal(phoneHref('+33 0 00 00 00 00'),'tel:+33000000000');
 assert.equal(validRecord('birthday',b.id,JSON.stringify({...b,phone:'invalid'})),false);
 assert.match(birthdayDue([b],{automatic:true},new Date(2027,0,1,8))[0].event.title,/N’oubliez pas de l’appeler/);
});
test('protocol gate drains old offline permits and only accepts v3 after preparation',()=>{
 const f={birthdayV3Since:1000};assert.ok(acceptsCalendarProtocol({},2));assert.ok(acceptsCalendarProtocol(f,3));assert.ok(!acceptsCalendarProtocol(f,2));
 assert.ok(!birthdayWritesReady(f,3,1000+CALENDAR_OFFLINE_DRAIN_MS-1,true));
 assert.ok(birthdayWritesReady(f,3,1000+CALENDAR_OFFLINE_DRAIN_MS,true));
 assert.ok(!birthdayWritesReady(f,2,1000+CALENDAR_OFFLINE_DRAIN_MS,true));
});
