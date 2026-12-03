import test from 'node:test';
import assert from 'node:assert/strict';
import { universePosition, relationshipClock, UNIVERSE_COUNT } from '../src/photo-universe.ts';
import {HOME_MODES,MODE_INTERVAL} from '../src/home-display.ts';

test('home starts with journey, then collage, and replaces the ribbon with the photo cluster at fifteen-second intervals',()=>{
 assert.deepEqual(HOME_MODES.map(mode=>mode.id),['journey','collage','heart','wall','cluster']);
 assert.equal(MODE_INTERVAL,15000);
});

test('phone formations use 24 larger cards with a four-column wall and bounded contours',()=>{
 for(const mode of ['heart','wall'])for(const phase of [0,.25,.5]){
  const points=Array.from({length:24},(_,index)=>universePosition(mode,index,24,phase,true));
  for(const point of points){assert.ok(Object.values(point).every(Number.isFinite));assert.ok(Math.abs(point.x)<=270);assert.ok(Math.abs(point.y)<=270)}
  if(mode==='wall'){assert.equal(new Set(points.map(point=>point.x)).size,4);assert.equal(new Set(points.map(point=>point.y)).size,6)}
 }
});

test('all contour formations keep every card finite and inside the scaled scene',()=>{
 for(const mode of ['heart','wall']){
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

test('flowing photographs exchange places along both fixed intersecting heart outlines',()=>{
 const signature=position=>Object.values(position).map(value=>Math.round(value*1e6)).join(',');
 for(const [mode,step] of [['heart',2/UNIVERSE_COUNT]]){
  const before=Array.from({length:UNIVERSE_COUNT},(_,i)=>universePosition(mode,i));
  const after=Array.from({length:UNIVERSE_COUNT},(_,i)=>universePosition(mode,i,UNIVERSE_COUNT,step));
  assert.deepEqual(new Set(after.map(signature)),new Set(before.map(signature)));
  assert.notEqual(signature(before[0]),signature(after[0]));
 }
});

test('double hearts overlap and intersect while retaining two separate heart contours',()=>{
 const points=Array.from({length:60},(_,i)=>universePosition('heart',i));
 const left=points.slice(0,30),right=points.slice(30);
 assert.ok(left.reduce((sum,p)=>sum+p.x,0)<0);assert.ok(right.reduce((sum,p)=>sum+p.x,0)>0);
 const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
 let intersections=0;
 for(let i=0;i<30;i++)for(let j=0;j<30;j++){
  const a=left[i],b=left[(i+1)%30],c=right[j],d=right[(j+1)%30];
  if(cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0)intersections++;
 }
 assert.ok(intersections>=2);
});

test('phone and desktop hearts keep deep notches, distinct points and negligible depth distortion',()=>{
 for(const [count,compact] of [[56,true],[80,false]]){
  const points=Array.from({length:count},(_,i)=>universePosition('heart',i,count,0,compact));
  for(const start of [0,count/2]){
   const heart=points.slice(start,start+count/2),notch=heart[0];
   assert.ok(notch.y-Math.min(...heart.map(p=>p.y))>50);
   assert.ok(Math.max(...heart.map(p=>p.y))-notch.y>280);
   assert.ok(heart.every(p=>Math.abs(p.z)<=6&&p.turn===0&&p.tilt===0));
  }
 }
});
