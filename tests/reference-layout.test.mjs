import test from 'node:test';
import assert from 'node:assert/strict';
import {referencePosition,morphReference,wallColumns,wallPage,WALL_CYCLE} from '../src/reference-layout.ts';

test('video wall has five aligned rows in ten desktop or six mobile strips',()=>{
 for(const compact of [false,true]){
  const columns=wallColumns(compact),points=Array.from({length:90},(_,i)=>referencePosition('wall',i,0,compact));
  const visible=points.filter(p=>p.opacity===1);
  assert.equal(visible.length,columns*5);assert.equal(new Set(visible.map(p=>p.x)).size,columns);
  for(let column=0;column<columns;column++){
   const strip=visible.filter((_,i)=>i%columns===column);
   assert.equal(new Set(strip.map(p=>p.turn)).size,1);
   for(let row=1;row<strip.length;row++)assert.ok(Math.abs(strip[row].y-strip[row-1].y-76)<1e-8);
  }
 }
});

test('each wall strip changes its pictures only at the edge-on midpoint, in left-to-right waves',()=>{
 for(let column=0;column<10;column++){
  const swap=5500+column*90;
  assert.equal(wallPage(swap-1,column),0);assert.equal(wallPage(swap,column),1);
  for(let row=0;row<5;row++)assert.ok(referencePosition('wall',column+row*10,swap).turn>87);
  assert.equal(wallPage(swap+WALL_CYCLE,column),2);
 }
});

test('double hearts have continuous motion and near/far photograph scale like the reference',()=>{
 for(const compact of [false,true]){
  const count=compact?60:90,points=Array.from({length:count},(_,i)=>referencePosition('heart',i,0,compact));
  assert.ok(Math.max(...points.map(p=>p.height))/Math.min(...points.map(p=>p.height))>1.3);
  assert.ok(points.some(p=>p.depth<0)&&points.some(p=>p.depth>0));
  for(let i=0;i<count;i++){
   const next=referencePosition('heart',i,16,compact),p=points[i];
   assert.ok(Math.hypot(next.x-p.x,next.y-p.y)<3);
  }
 }
});

test('photo cluster fills an oval around a larger fixed foreground photograph',()=>{
 for(const compact of [false,true])for(const time of [0,5000,50000,100000]){
  const points=Array.from({length:compact?60:90},(_,i)=>referencePosition('cluster',i,time,compact));
  const main=points[0],others=points.slice(1);
  assert.equal(main.x,0);assert.equal(main.opacity,1);
  assert.ok(others.every(p=>p.depth<main.depth&&p.height<main.height&&p.width<main.width));
  assert.ok(Math.max(...others.map(p=>p.y))-Math.min(...others.map(p=>p.y))>300);
  assert.ok(others.some(p=>p.depth<0)&&others.some(p=>p.depth>0));
  for(const p of points)assert.ok(Object.values(p).every(Number.isFinite));
 }
});

test('mode transition contracts through a compact cloud and arrives exactly at its moving target',()=>{
 for(let i=0;i<90;i++){
  const a=referencePosition('heart',i),b=referencePosition('wall',i);
  assert.deepEqual(morphReference(a,b,0,i),a);assert.deepEqual(morphReference(a,b,1,i),b);
  const middle=morphReference(a,b,.4,i);assert.ok(Math.abs(middle.x)<=150&&Math.abs(middle.y)<=83);
  for(const progress of [.1,.39,.41,.9])assert.ok(Object.values(morphReference(a,b,progress,i)).every(Number.isFinite));
 }
});

test('phone dual hearts uniformly fit the desktop composition instead of squeezing the heart width',()=>{
 // Index zero has the same normalized position on both contours at either density.
 const desktop=referencePosition('heart',0,0,false),phone=referencePosition('heart',0,0,true);
 for(const key of ['x','y','width','height'])assert.ok(Math.abs(phone[key]-desktop[key]*.72)<1e-8);
});
