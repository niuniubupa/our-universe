import test from 'node:test';
import assert from 'node:assert/strict';
import {waitForBookPaint} from '../src/book-paint.ts';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
test('mobile book handoff waits for the live images to exist, decode, and paint before removing its destination',async()=>{
 const oldRaf=globalThis.requestAnimationFrame,oldCancel=globalThis.cancelAnimationFrame;let frames=0;
 globalThis.requestAnimationFrame=fn=>setTimeout(()=>{frames++;fn()},1);globalThis.cancelAnimationFrame=clearTimeout;
 try{const images=[];let done=false,finish,resolveDone;const completion=new Promise(resolve=>{resolveDone=resolve});const stop=waitForBookPaint({querySelectorAll:()=>images},1,()=>{done=true;resolveDone()},1000);
  await wait(30);assert.equal(done,false);images.push({complete:true,naturalWidth:400,decode:()=>new Promise(r=>{finish=r})});while(!finish)await wait(1);assert.equal(done,false);finish();await completion;assert.equal(done,true);assert.ok(frames>=2);stop();
 }finally{globalThis.requestAnimationFrame=oldRaf;globalThis.cancelAnimationFrame=oldCancel}
});
test('cancelled book handoffs never commit and unavailable images have a bounded wait',async()=>{
 const oldRaf=globalThis.requestAnimationFrame,oldCancel=globalThis.cancelAnimationFrame;globalThis.requestAnimationFrame=fn=>setTimeout(fn,1);globalThis.cancelAnimationFrame=clearTimeout;
 try{let done=0;const stop=waitForBookPaint({querySelectorAll:()=>[]},1,()=>done++,10);stop();await wait(40);assert.equal(done,0);await new Promise(resolve=>waitForBookPaint({querySelectorAll:()=>[]},1,()=>{done++;resolve()},10));assert.equal(done,1)}finally{globalThis.requestAnimationFrame=oldRaf;globalThis.cancelAnimationFrame=oldCancel}
});
