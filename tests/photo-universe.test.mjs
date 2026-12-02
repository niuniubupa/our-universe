import test from 'node:test';
import assert from 'node:assert/strict';
import { universePosition, relationshipClock, UNIVERSE_COUNT } from '../src/photo-universe.ts';

test('phone formations use 24 larger cards with a four-column wall and bounded contours',()=>{
 for(const mode of ['heart','wall','sphere','ring'])for(const phase of [0,.25,.5]){
  const points=Array.from({length:24},(_,index)=>universePosition(mode,index,24,phase,true));
  for(const point of points){assert.ok(Object.values(point).every(Number.isFinite));assert.ok(Math.abs(point.x)<=270);assert.ok(Math.abs(point.y)<=270)}
  if(mode==='wall'){assert.equal(new Set(points.map(point=>point.x)).size,4);assert.equal(new Set(points.map(point=>point.y)).size,6)}
 }
});

test('all four formations keep every card finite and inside the scaled scene',()=>{
 for(const mode of ['heart','wall','sphere','ring']){
  const positions=Array.from({length:UNIVERSE_COUNT},(_,i)=>universePosition(mode,i));
  for(const position of positions){
   assert.ok(Object.values(position).every(Number.isFinite));
   assert.ok(Math.abs(position.x)<440);
   assert.ok(Math.abs(position.y)<290);
   assert.ok(Math.abs(position.z)<260);
  }
  assert.equal(new Set(positions.map(p=>`${p.x},${p.y},${p.z}`)).size,UNIVERSE_COUNT);
 }
});

test('relationship timer uses the chosen Shanghai calendar date and treats the first day as day one',()=>{
 const first=Date.parse('2026-09-07T00:00:00+08:00');
 assert.deepEqual(relationshipClock('2026-09-07',first),{days:1,hours:0,minutes:0,seconds:0});
 assert.deepEqual(relationshipClock('2026-09-07',first+86400000+3661000),{days:2,hours:1,minutes:1,seconds:1});
 assert.equal(relationshipClock('2026-09-07',first-1000),null);
 assert.equal(relationshipClock(''),null);
});

test('flowing photographs exchange places along the same heart and double-ring outlines',()=>{
 const signature=position=>Object.values(position).map(value=>Math.round(value*1e6)).join(',');
 for(const [mode,step] of [['heart',1/UNIVERSE_COUNT],['ring',2/UNIVERSE_COUNT]]){
  const before=Array.from({length:UNIVERSE_COUNT},(_,i)=>universePosition(mode,i));
  const after=Array.from({length:UNIVERSE_COUNT},(_,i)=>universePosition(mode,i,UNIVERSE_COUNT,step));
  assert.deepEqual(new Set(after.map(signature)),new Set(before.map(signature)));
  assert.notEqual(signature(before[0]),signature(after[0]));
 }
});
