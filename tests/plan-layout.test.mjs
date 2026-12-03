import test from 'node:test';
import assert from 'node:assert/strict';
import {arrangePlans,planCalendar,planProgress,planDays} from '../src/plan-layout.ts';
const plan=(id,event_date,extra={})=>({id,kind:'wish',title:id,event_date,done:false,created_at:'2026-12-01T12:00:00Z',...extra});
test('the nearest incomplete dated plan is featured, including today and dated wishes',()=>{
 const data=[plan('later','2026-12-16',{kind:'anniversary'}),plan('today','2026-12-03'),plan('old','2026-12-02'),plan('wish',null),plan('done','2026-12-03',{done:true}),plan('diary','2026-12-03',{kind:'diary'})];
 const grouped=arrangePlans(data,'2026-12-03');
 assert.equal(grouped.featured.id,'today');assert.equal(grouped.scheduledCount,2);
 assert.deepEqual(grouped.upcoming.map(p=>p.id),['later']);assert.deepEqual(grouped.wishes.map(p=>p.id),['wish']);
 assert.deepEqual(grouped.overdue.map(p=>p.id),['old']);assert.deepEqual(grouped.completed.map(p=>p.id),['done']);
 assert.equal(data[0].id,'later');assert.equal(grouped.overdue[0].done,false);
});
test('no upcoming dates leaves a real empty featured state without promoting completed or overdue records',()=>{
 const grouped=arrangePlans([plan('old','2026-12-02'),plan('done','2026-12-16',{done:true}),plan('wish',null)],'2026-12-03');
 assert.equal(grouped.featured,undefined);assert.equal(grouped.scheduledCount,0);
});
test('calendar marks the actual selected date and lays out Monday-first weeks and leap years',()=>{
 const december=planCalendar('2026-12-16');assert.equal(december.cells[0],null);assert.equal(december.cells[1],1);assert.equal(december.day,16);
 assert.equal(december.cells.filter(Boolean).length,31);assert.equal(december.cells.length%7,0);
 const leap=planCalendar('2024-02-29');assert.equal(leap.cells.filter(Boolean).length,29);
});
test('countdown and progress handle today, past dates and same-day creation without invalid values',()=>{
 assert.equal(planDays('2026-12-03','2026-12-16'),13);assert.equal(planDays('2026-12-03','2026-12-03'),0);
 assert.equal(planProgress(plan('e','2026-12-11'),'2026-12-06'),.5);
 assert.equal(planProgress(plan('e','2026-12-11'),'2026-11-30'),0);
 assert.equal(planProgress(plan('e','2026-12-11'),'2026-12-12'),1);
 assert.equal(planProgress(plan('e','2026-12-01'),'2026-12-01'),1);
});
