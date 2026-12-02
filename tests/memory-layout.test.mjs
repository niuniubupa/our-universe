import test from 'node:test';
import assert from 'node:assert/strict';
import {collageSlot,journeyPosition} from '../src/memory-layout.ts';

test('collage uses varied sizes without overlapping photographs on desktop or phone',()=>{
 for(const compact of [false,true]){
  const slots=Array.from({length:compact?10:16},(_,i)=>collageSlot(i,compact));
  assert.ok(new Set(slots.map(p=>`${p.width},${p.height}`)).size>=3);
  for(const p of slots){assert.ok(Object.values(p).every(Number.isFinite));assert.ok(p.width>0&&p.height>0);assert.ok(Math.abs(p.x)+p.width/2<=(compact?300:440));assert.ok(Math.abs(p.y)+p.height/2<290);}
  for(let i=0;i<slots.length;i++)for(let j=i+1;j<slots.length;j++){
   const a=slots[i],b=slots[j];assert.ok(Math.abs(a.x-b.x)>=(a.width+b.width)/2||Math.abs(a.y-b.y)>=(a.height+b.height)/2,`overlapping slots ${i},${j}`);
  }
 }
});

test('journey has continuous depth, distinct positions and a transparent loop boundary',()=>{
 for(const compact of [false,true])for(const phase of [0,.1,.5,.99]){
  const positions=Array.from({length:compact?24:48},(_,i)=>journeyPosition(i,phase,compact));
  assert.equal(new Set(positions.map(p=>`${p.x},${p.y},${p.z}`)).size,positions.length);
  for(const p of positions){assert.ok(Object.values(p).every(Number.isFinite));assert.ok(p.opacity>=0&&p.opacity<=1);assert.ok(p.z>=-1100&&p.z<350);}
 }
 const before=journeyPosition(0,.9999),after=journeyPosition(0,0);
 assert.ok(before.opacity<.01);assert.equal(after.opacity,0);
 const a=journeyPosition(5,.1),b=journeyPosition(5,.1001);
 assert.ok(b.z>a.z&&b.z-a.z<1);
});
