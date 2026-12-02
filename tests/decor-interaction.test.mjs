import test from 'node:test';
import assert from 'node:assert/strict';
import {touchingDecor,oppositePerson,giftPose,giftStage} from '../src/decor-interaction.ts';
test('only nearby visible characters can start an encounter',()=>{
 const boy={x:10,y:100,width:70,height:70};
 assert.equal(touchingDecor(boy,{x:20,y:150,width:60,height:80}),true);
 assert.equal(touchingDecor(boy,{x:85,y:110,width:60,height:80}),true);
 assert.equal(touchingDecor(boy,{x:400,y:100,width:60,height:80}),false);
 assert.equal(touchingDecor(boy,{x:10,y:100,width:0,height:0}),false);
});
test('flowers, pets and letters support both senders with distinct matching poses',()=>{
 assert.equal(oppositePerson('boy'),'girl');assert.equal(oppositePerson('girl'),'boy');
 const poses=[];for(const item of ['roses','cat','dog','letter']){const male=giftPose(item,'boy'),female=giftPose(item,'girl');assert.equal(female,male+1);poses.push(male,female)}
 assert.deepEqual(poses,[0,1,2,3,4,5,6,7]);
});
test('encounters always show, transfer, receive, and finish; pets take longer to run',()=>{
 assert.equal(giftStage(0,'roses'),'show');assert.equal(giftStage(2200,'roses'),'travel');assert.equal(giftStage(4000,'roses'),'receive');assert.equal(giftStage(6400,'roses'),'done');
 assert.equal(giftStage(4200,'cat'),'travel');assert.equal(giftStage(4600,'cat'),'receive');assert.equal(giftStage(7000,'cat'),'done');
});
