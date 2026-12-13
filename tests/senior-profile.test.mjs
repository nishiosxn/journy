import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SENIOR_BIRTHDAY_ID,seniorAge} from '../shared/senior-profile.ts';
import {birthdayNotices,birthdaysOn,birthdayDue} from '../src/birthdays.ts';
test('age and personal wishes, including leap day and same-name duplicate',()=>{
 const b={id:SENIOR_BIRTHDAY_ID,name:'Senior fictif',date:'1952-02-29'},d={...b,id:'ordinary'};
 assert.equal(seniorAge(b.date,'2027-02-27'),74);
 assert.equal(seniorAge(b.date,'2027-02-28'),75);
 assert.equal(birthdaysOn([d,b],'2027-02-28').length,1);
 assert.match(birthdayNotices([b,d],'2027-02-28',true)[0].text,/Joyeux anniversaire Senior fictif.*75 ans/);
 assert.match(birthdayNotices([b],'2027-02-27',true)[0].text,/Demain, c’est votre anniversaire/);
 assert.match(birthdayNotices([b],'2027-02-28')[0].text,/anniversaire de Senior fictif/);
 assert.match(birthdayDue([b],{automatic:true},new Date(2027,1,28,8))[0].event.title,/Joyeux anniversaire/);
});
