import test from 'node:test';
import assert from 'node:assert/strict';
import {frameClock,visibleAnimation} from '../src/visible-animation.ts';
import {referenceCardCount,referencePosition,referenceCardTransform,wallColumns} from '../src/reference-layout.ts';
test('phone animation caps painting near 30fps without changing elapsed motion time, and resets after suspension',()=>{
 const clock=frameClock(1000/30);let paints=0,elapsed=0;
 for(let frame=0;frame<=120;frame++){const delta=clock.advance(frame*1000/120);if(delta!==null){paints++;elapsed+=delta}}
 assert.ok(paints<=31&&paints>=30);assert.ok(Math.abs(elapsed-1000)<1);
 clock.reset();assert.equal(clock.advance(600000),0);assert.ok(clock.advance(600034)<35);
});
test('only the five visible wall rows are mounted; mobile formations use fewer cards with complete finite geometry',()=>{
 for(const compact of [false,true]){
  assert.equal(referenceCardCount('wall',compact),wallColumns(compact)*5);
  for(const mode of ['wall','heart','cluster']){
   const count=referenceCardCount(mode,compact);
   for(let i=0;i<count;i++){
    const base=referencePosition(mode,i,0,compact),p=referencePosition(mode,i,3750,compact);
    assert.ok(p.opacity>0);assert.ok(Object.values(p).every(Number.isFinite));
    const scale=referenceCardTransform(p,base).match(/scale\(([^,]+),([^\)]+)\)/);
    assert.ok(Math.abs(Number(scale[1])*base.width-p.width)<1e-8);
    assert.ok(Math.abs(Number(scale[2])*base.height-p.height)<1e-8);
   }
  }
 }
 assert.equal(referenceCardCount('heart',true),48);assert.equal(referenceCardCount('cluster',true),36);
});
test('offscreen and hidden animations cancel frames and resume without fast forwarding; cleanup removes observers',()=>{
 const old={document:globalThis.document,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame,IntersectionObserver:globalThis.IntersectionObserver};
 let id=0,callback,disconnected=false;const frames=new Map(),listeners=new Map(),deltas=[];
 globalThis.document={hidden:false,addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:name=>listeners.delete(name)};
 globalThis.requestAnimationFrame=fn=>{frames.set(++id,fn);return id};globalThis.cancelAnimationFrame=id=>frames.delete(id);
 globalThis.IntersectionObserver=class{constructor(fn){callback=fn}observe(){}disconnect(){disconnected=true}};
 const tick=stamp=>{const pending=[...frames];frames.clear();for(const[,fn]of pending)fn(stamp)};
 try{
  const stop=visibleAnimation({},1000/30,delta=>deltas.push(delta));tick(0);tick(34);assert.ok(deltas.includes(34));
  callback([{isIntersecting:false}]);assert.equal(frames.size,0);
  callback([{isIntersecting:true}]);tick(500000);assert.equal(deltas.at(-1),0);
  document.hidden=true;listeners.get('visibilitychange')();assert.equal(frames.size,0);
  document.hidden=false;listeners.get('visibilitychange')();tick(600000);assert.equal(deltas.at(-1),0);
  stop();assert.equal(frames.size,0);assert.equal(listeners.size,0);assert.equal(disconnected,true);
 }finally{Object.assign(globalThis,old)}
});
