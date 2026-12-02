import test from 'node:test';
import assert from 'node:assert/strict';
import {collageSlot,journeyPosition,COLLAGE_COUNT,JOURNEY_DURATION} from '../src/memory-layout.ts';

test('collage uses varied sizes without overlapping photographs on desktop or phone',()=>{
 for(const compact of [false,true]){
  const slots=Array.from({length:COLLAGE_COUNT},(_,i)=>collageSlot(i,compact));
  assert.ok(new Set(slots.map(p=>`${p.width},${p.height}`)).size>=3);
  for(const p of slots){assert.ok(Object.values(p).every(Number.isFinite));assert.ok(p.width>0&&p.height>0);assert.ok(Math.abs(p.x)+p.width/2<=(compact?300:440));assert.ok(Math.abs(p.y)+p.height/2<290);}
  for(let i=0;i<slots.length;i++)for(let j=i+1;j<slots.length;j++){
   const a=slots[i],b=slots[j];assert.ok(Math.abs(a.x-b.x)>=(a.width+b.width)/2||Math.abs(a.y-b.y)>=(a.height+b.height)/2,`overlapping slots ${i},${j}`);
  }
 }
});

test('collage has two symmetric heart lobes, a visible notch, and one narrow bottom point',()=>{
 for(const compact of [false,true]){
  const slots=Array.from({length:COLLAGE_COUNT},(_,i)=>collageSlot(i,compact));
  const covers=(x,y)=>slots.some(p=>Math.abs(x-p.x)<p.width/2&&Math.abs(y-p.y)<p.height/2);
  const unitX=compact?50:70;
  assert.equal(covers(0,-230),false);
  assert.equal(covers(-2.5*unitX,-230),true);assert.equal(covers(2.5*unitX,-230),true);
  assert.equal(covers(0,230),true);assert.equal(covers(2.5*unitX,230),false);
  for(const slot of slots)assert.ok(slots.some(other=>Math.abs(other.x+slot.x)<.001&&other.y===slot.y&&other.width===slot.width&&other.height===slot.height));
 }
});

test('journey has continuous depth, distinct positions and a transparent loop boundary',()=>{
 for(const compact of [false,true])for(const phase of [0,.1,.5,.99]){
  const positions=Array.from({length:compact?32:64},(_,i)=>journeyPosition(i,phase,compact));
  assert.equal(new Set(positions.map(p=>`${p.x},${p.y},${p.z}`)).size,positions.length);
  for(const p of positions){assert.ok(Object.values(p).every(Number.isFinite));assert.ok(p.opacity>=0&&p.opacity<=1);assert.ok(p.z>=-2200&&p.z<900);}
 }
 const before=journeyPosition(0,.9999),after=journeyPosition(0,0);
 assert.ok(before.opacity<.01);assert.equal(after.opacity,0);
 const a=journeyPosition(5,.1),b=journeyPosition(5,.1001);
 assert.ok(b.z>a.z&&b.z-a.z<1);
});

test('journey accelerates visually towards the camera and passes out through the frame',()=>{
 const perspective=1050;
 const far=journeyPosition(0,.1),middle=journeyPosition(0,.55),near=journeyPosition(0,.96);
 const magnify=p=>perspective/(perspective-p.z);
 assert.ok(magnify(near)/magnify(far)>10);
 assert.ok(magnify(near)-magnify(middle)>magnify(middle)-magnify(far));
 assert.ok(near.opacity>.8);assert.ok(JOURNEY_DURATION<=16000);
});
