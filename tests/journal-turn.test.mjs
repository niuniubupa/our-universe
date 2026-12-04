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

import {mobileJournalSwipe} from '../src/journal-turn.ts';
test('phone swipes work on narrow and wide screens, keep vertical scrolling and require deliberate horizontal intent',()=>{
 for(const width of [320,390,760]){
  assert.equal(mobileJournalSwipe(160,200,100,205,width),1);
  assert.equal(mobileJournalSwipe(100,200,160,205,width),-1);
  assert.equal(mobileJournalSwipe(160,200,151,202,width),null);
  assert.equal(mobileJournalSwipe(160,200,120,290,width),null);
  assert.equal(mobileJournalSwipe(160,200,100,260,width),null);
 }
});

import {mobileBookTurnProgress,mobileBookRelease} from '../src/journal-turn.ts';
test('phone book follows the finger to the right for next spread, reverses and springs back on short or vertical gestures',()=>{
 assert.equal(mobileBookTurnProgress(50,50,400,1),0);
 assert.equal(mobileBookTurnProgress(50,200,400,1),.5);
 assert.equal(mobileBookTurnProgress(50,500,400,1),1);
 assert.equal(mobileBookTurnProgress(50,25,400,1),0);
 assert.equal(mobileBookTurnProgress(300,150,400,-1),.5);
 assert.equal(mobileBookRelease(50,100,200,105,400,1),true);
 assert.equal(mobileBookRelease(300,100,150,105,400,-1),true);
 assert.equal(mobileBookRelease(50,100,60,105,400,1),false);
 assert.equal(mobileBookRelease(50,100,200,350,400,1),false);
 assert.equal(mobileBookRelease(50,100,25,100,400,1),false);
});

import {mobileBookShouldCommit} from '../src/journal-turn.ts';
test('lifting the finger commits from last valid move, even when release coordinates are missing, and keeps deliberate reversals',()=>{
 assert.equal(mobileBookShouldCommit(.4),true);assert.equal(mobileBookShouldCommit(.12),true);
 assert.equal(mobileBookShouldCommit(.05),false);assert.equal(mobileBookShouldCommit(0),false);
 assert.equal(mobileBookShouldCommit(.9,true),false);assert.equal(mobileBookShouldCommit(NaN),false);
});
