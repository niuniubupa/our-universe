import test from 'node:test';
import assert from 'node:assert/strict';
import {petStage,petRoute,nearbyOwner,petVisitDelay,createPetVisit} from '../src/pet-interaction.ts';
test('pet deliveries finish at the owner, while play encounters can return',()=>{
 assert.equal(petStage(0,'delivery'),'approach');assert.equal(petStage(2200,'delivery'),'offer');
 assert.equal(petStage(3000,'delivery'),'done');
 assert.equal(petStage(900,'play'),'offer');assert.equal(petStage(2700,'play'),'return');assert.equal(petStage(4900,'play'),'done');
});
test('either pet takes its gift to the nearest person on either side',()=>{
 const left={x:0,y:100,width:60,height:90},right={...left,x:900};
 assert.equal(nearbyOwner({...left,x:40},left,right),'boy');
 assert.equal(nearbyOwner({...right,x:850},left,right),'girl');
});

test('pet routes join at the owner; only play uses the route back home',()=>{
 const home={x:25,y:400,width:124,height:186};
 for(const kind of ['delivery','petting','play']){
  const task={kind,pet:'dog',home,otherHome:{...home,x:180,width:76,height:114},destination:{x:30,y:100,width:136,height:136},stage:'approach',sequence:1};
  for(const index of kind==='play'?[0,1]:[0]){
   const approach=petRoute(task,index),offer=petRoute({...task,stage:'offer'},index),back=petRoute({...task,stage:'return'},index);
   assert.deepEqual(approach.to,offer.from);
   if(kind==='play'){assert.deepEqual(offer.to,back.from);assert.deepEqual(back.to,approach.home)}
   else assert.equal(petStage(kind==='delivery'?3000:4000,kind),'done');
   assert.deepEqual(approach.from,approach.home);
  }
 }
});
test('petting ends beside the owner with no cross-side return phase',()=>{
 assert.equal(petStage(2199,'petting'),'approach');
 assert.equal(petStage(2200,'petting'),'offer');
 assert.equal(petStage(3999,'petting'),'offer');
 assert.equal(petStage(4000,'petting'),'done');
 assert.equal(petStage(6200,'petting'),'done');
});

test('both pets can deliberately visit either owner and visits are spaced apart',()=>{
 const cat={x:20,y:500,width:60,height:90},dog={...cat,x:900};
 const boy={...cat,y:100},girl={...dog,y:100};
 for(const petRandom of [0,.99])for(const ownerRandom of [0,.99]){
  let i=0;const values=[petRandom,ownerRandom];
  const task=createPetVisit(cat,dog,boy,girl,()=>values[i++],123);
  assert.equal(task.pet,petRandom<.5?'cat':'dog');
  assert.equal(task.owner,ownerRandom<.5?'boy':'girl');
  assert.deepEqual(task.destination,ownerRandom<.5?boy:girl);
  assert.equal(task.kind,'petting');assert.equal(task.gift,undefined);
 }
 assert.equal(petVisitDelay(()=>0),18000);
 assert.equal(petVisitDelay(()=>1),34000);
});
