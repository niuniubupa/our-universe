import test from 'node:test';
import assert from 'node:assert/strict';
import {journalTurnProgress,journalTurnFaces,journalStackIndices} from '../src/journal-turn.ts';
test('real front, reverse and revealed pages remain contiguous in both turn directions',()=>{
 assert.deepEqual(journalTurnFaces(2,2,1),{front:3,back:4,underLeft:2,underRight:5});
 assert.deepEqual(journalTurnFaces(4,2,-1),{front:4,back:3,underLeft:2,underRight:5});
 assert.equal(journalTurnFaces(2,1,1).underLeft,3);
 assert.equal(journalTurnFaces(2,1,-1).underLeft,1);
});
test('drag follows direction, clamps at either edge and can reverse before release',()=>{
 assert.equal(journalTurnProgress(800,800,1000,1,false),0);
 assert.equal(journalTurnProgress(800,550,1000,1,false),.5);
 assert.equal(journalTurnProgress(800,0,1000,1,false),1);
 assert.equal(journalTurnProgress(800,900,1000,1,false),0);
 assert.equal(journalTurnProgress(100,350,1000,-1,false),.5);
 assert.equal(journalTurnProgress(300,150,400,1,true),.5);
});
test('exposed stack pages always refer to available real contents, even in a short book',()=>{
 for(const total of [1,2,3,7,30])for(const base of [0,total-1])for(const step of [1,2])for(const side of ['left','right']){
  const indices=journalStackIndices(total,base,step,side);
  assert.ok(indices.length>0&&indices.length<=4);
  assert.equal(new Set(indices).size,indices.length);
  assert.ok(indices.every(i=>i>=0&&i<total));
 }
});
