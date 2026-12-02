import test from 'node:test';
import assert from 'node:assert/strict';
import { homeMemories } from '../src/home-memories.ts';

test('home feed uses capture dates, groups the same day and never dates an undated photo by its upload',()=>{
 const photos=[
  {id:'old',taken_on:'2026-07-09',created_at:'2026-12-01T10:00:00Z'},
  {id:'same-day',taken_on:'2026-07-09',created_at:'2026-12-01T11:00:00Z'},
  {id:'undated',taken_on:null,created_at:'2026-12-02T11:00:00Z'},
 ];
 const diary={id:'letter',kind:'diary',private:false,created_at:'2026-11-30T17:00:00Z'};
 const result=homeMemories(photos,[diary],[]);
 assert.equal(result[0].date,'2026-12-01');
 assert.equal(result[1].date,'2026-07-09');
 assert.deepEqual(result[1].photos.map(photo=>photo.id),['old','same-day']);
 assert.equal(result.at(-1).date,null);
});

test('shared home feed excludes private diaries and unfinished plans',()=>{
 const result=homeMemories([], [
  {id:'private',kind:'diary',private:true,created_at:'2026-12-01T10:00:00Z'},
  {id:'shared',kind:'diary',private:false,created_at:'2026-12-01T10:00:00Z'},
 ],[
  {id:'done',kind:'wish',done:true,private:false,event_date:'2026-11-29'},
  {id:'pending',kind:'anniversary',done:false,private:false,event_date:'2026-12-02'},
  {id:'no-date',kind:'wish',done:true,private:false,event_date:null},
 ]);
 assert.deepEqual(result.map(memory=>memory.key),['shared','done','no-date']);
 assert.equal(result.at(-1).date,null);
});
