import test from 'node:test';import assert from 'node:assert/strict';import {bindBookTouch} from '../src/book-touch.ts';
test('native phone moves can prevent horizontal browser gestures, end the tracked finger, and clean up listeners',()=>{
 const listeners=new Map(),calls=[];let prevented=0;
 const element={addEventListener:(name,fn,options)=>listeners.set(name,{fn,options}),removeEventListener:name=>listeners.delete(name)};
 const stop=bindBookTouch(element,{start:e=>calls.push(['start',e.clientX,e.pointerId,e.touch]),move:e=>{e.preventDefault();calls.push(['move',e.clientX])},end:(e,cancel)=>calls.push(['end',cancel,e.pointerId])});
 const event=(type,x,touches=1,id=7)=>({type,target:element,cancelable:true,preventDefault:()=>prevented++,touches:Array.from({length:touches},(_,i)=>({identifier:id+i,clientX:x,clientY:100})),changedTouches:[{identifier:id,clientX:x,clientY:100}]});
 assert.equal(listeners.get('touchmove').options.passive,false);
 listeners.get('touchstart').fn(event('touchstart',50));listeners.get('touchmove').fn(event('touchmove',180));listeners.get('touchend').fn(event('touchend',180,0));
 assert.deepEqual(calls,[['start',50,7,true],['move',180],['end',false,7]]);assert.equal(prevented,1);
 listeners.get('touchmove').fn(event('touchmove',200));assert.equal(calls.length,3);
 listeners.get('touchstart').fn(event('touchstart',50));listeners.get('touchstart').fn(event('touchstart',50,2));assert.deepEqual(calls.at(-1),['end',true,7]);
 listeners.get('touchstart').fn(event('touchstart',50));listeners.get('touchcancel').fn(event('touchcancel',80,0));assert.deepEqual(calls.at(-1),['end',true,7]);stop();assert.equal(listeners.size,0);
});
