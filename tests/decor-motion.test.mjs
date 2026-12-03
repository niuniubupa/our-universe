import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceDecorMotion} from '../src/decor-motion.ts';

test('crossing pets retain their real intermediate position instead of jumping to the opposite lane',()=>{
 let motion={from:{x:1200,y:250},to:{x:20,y:400},duration:8000,elapsed:0};
 let previous=motion.from;
 for(let i=0;i<160;i++){
  const result=advanceDecorMotion(motion,50);
  assert.ok(Math.abs(result.point.x-previous.x)<12);
  previous=result.point;
  if(result.motion)motion=result.motion;
  else assert.deepEqual(result.point,{x:20,y:400});
 }
});
test('tab suspension cannot fast forward a crossing pet to its destination',()=>{
 const motion={from:{x:1200,y:250},to:{x:20,y:400},duration:8000,elapsed:2500};
 assert.deepEqual(advanceDecorMotion(motion,30000),advanceDecorMotion(motion,50));
 const paused=advanceDecorMotion(motion,0);
 assert.equal(paused.motion.elapsed,2500);
});
