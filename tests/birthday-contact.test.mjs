import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validPhone,phoneHref,birthdayForProtocol,preserveBirthdayContacts} from '../shared/birthday-contact.ts';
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

test('compatibility mode immediately enables v3 writes only when enabled; legacy reads remain allowed',()=>{
 const f={birthdayCompatibilityV1:true,birthdayV3Used:true,permissionV3Used:true};
 assert.equal(acceptsCalendarProtocol(f,2),true);
 assert.equal(acceptsCalendarProtocol(f,3),true);
 assert.equal(acceptsCalendarProtocol({...f,calendarV2Used:true},undefined),false);
 assert.equal(birthdayWritesReady(f,4,1000,true),true);
 assert.equal(birthdayWritesReady(f,3,1000,true),false);
 assert.equal(birthdayWritesReady(f,4,1000,false),false);
 assert.equal(birthdayWritesReady(f,2,1000,true),false);
 const old=JSON.stringify({id:'b',name:'Old',date:'2000-01-01',lastName:'Example',phone:'+33000000000'});
 const legacy=birthdayForProtocol(old,2);
 assert.deepEqual(JSON.parse(legacy),{id:'b',name:'Old',date:'2000-01-01'});
 assert.equal(birthdayForProtocol(old,3),legacy);
 assert.equal(birthdayForProtocol(old,4),old);
 const changed=JSON.stringify({...JSON.parse(legacy),name:'New'});
 assert.deepEqual(JSON.parse(preserveBirthdayContacts(changed,old,2)),{...JSON.parse(old),name:'New'});
 assert.deepEqual(JSON.parse(preserveBirthdayContacts(changed,old,3)),{...JSON.parse(old),name:'New'});
 assert.equal(preserveBirthdayContacts(changed,old,4),changed);
});

import {changedBirthdayContacts,mergeBirthdayContactIntent} from '../shared/birthday-contact.ts';
test('explicit contact intent preserves unobserved values and supports deliberate clear',()=>{
 const old=JSON.stringify({id:'b',name:'Old',date:'2000-01-01',lastName:'Family',phone:'+33000000000'});
 const legacy=JSON.stringify({id:'b',name:'New',date:'2000-01-01'});
 assert.deepEqual(JSON.parse(mergeBirthdayContactIntent(legacy,old)),{...JSON.parse(old),name:'New'});
 assert.deepEqual(JSON.parse(mergeBirthdayContactIntent(legacy,old,['phone'])),{...JSON.parse(legacy),lastName:'Family'});
 assert.deepEqual(changedBirthdayContacts(old,legacy),['lastName','phone']);
 assert.deepEqual(changedBirthdayContacts(legacy,JSON.stringify({...JSON.parse(legacy),name:'Another'})),[]);
});
