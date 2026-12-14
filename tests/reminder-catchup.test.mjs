import test from 'node:test';import assert from 'node:assert/strict';import {dueReminders,defaultReminders} from '../src/reminders.ts';
const p={...defaultReminders};const e={id:'fixture',title:'Fixture',date:'2027-01-05',time:'15:00',reminder:true,cat:'Autre'};
const at=t=>new Date('2027-01-05T'+t+':00');
test('catch up latest elapsed lead until appointment, no backlog or all-day alert',()=>{
 assert.equal(dueReminders([e],p,at('13:50')).length,0);
 assert.equal(dueReminders([e],p,at('14:20'))[0].lead,60);
 assert.deepEqual(dueReminders([e],p,at('14:50')).map(r=>r.lead),[15]);
 assert.equal(dueReminders([e],p,at('15:00')).length,0);
 assert.equal(dueReminders([{...e,allDay:true}],p,at('14:50')).length,0);
 assert.equal(dueReminders([e],{...p,automatic:false},at('14:50')).length,0);
 const prior={...e,date:'2027-01-06',reminderLeads:[1440,60]};
 assert.equal(dueReminders([prior],p,at('15:30'))[0].lead,1440);
});
