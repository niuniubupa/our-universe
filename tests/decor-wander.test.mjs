import test from 'node:test';
import assert from 'node:assert/strict';
import {decorSide,initialDecorPoints,nextDecorPoint,theatreFrame,separatedDecorPoint} from '../src/decor-wander.ts';

test('boy stays left and girl right regardless of ordering; six actors start three per side on phones too',()=>{
 assert.equal(decorSide('boy',1),'left');assert.equal(decorSide('girl',0),'right');
 const names=['boy','girl','cat','dog','roses','letter'];
 for(const [width,height] of [[1366,650],[390,600],[320,420]]){
  const items=names.map((name,index)=>({index,width:48,height:index<2?48:72,side:decorSide(name,index)}));
  const points=initialDecorPoints(width,height,items,()=>.5);
  assert.equal(items.filter(item=>item.side==='left').length,3);
  for(const side of ['left','right']){
   const column=items.filter(item=>item.side===side);
   for(const item of column){const p=points.get(item.index);assert.ok(side==='left'?p.x<width/2:p.x>width/2);assert.ok(p.y>0);}
   for(let i=1;i<column.length;i++)assert.ok(points.get(column[i].index).y>=points.get(column[i-1].index).y+column[i-1].height);
  }
 }
});
test('initial actors are separated on both sides before wandering starts',()=>{
 const items=[74,74,111,111,111,111,168].map((height,index)=>({index,width:index===6?150:74,height}));
 const points=initialDecorPoints(1366,650,items,()=>.5);
 for(const side of[0,1]){const column=items.filter(item=>item.index%2===side);for(let i=1;i<column.length;i++)assert.ok(points.get(column[i].index).y>points.get(column[i-1].index).y+column[i-1].height)}
 assert.ok(points.get(0).x<points.get(1).x);
});
test('roaming decorations stay in bounds and near page margins across screen sizes',()=>{
 for(const [width,height,size]of[[1920,900,205],[1366,650,150],[390,650,110],[320,200,110]])for(const side of ['left','right'])for(const random of [()=>0,()=>.5,()=>.999]){
  const point=nextDecorPoint(width,height,size,size*1.12,side,random);
  assert.ok(point.x>=0 && point.x+size<=width);assert.ok(point.y>=0 && point.y+size*1.12<=height);
  assert.ok(side==='left'?point.x<=90:point.x>=width-size-90);
 }
 const previous={x:0,y:400};const point=nextDecorPoint(1366,800,100,100,'left',()=>0,previous);assert.ok(Math.abs(point.y-previous.y)<=160);
});
test('couple story progresses from raised hand through sulking and apology to reconciliation, then rests',()=>{
 assert.deepEqual([0,2.1,5,9,12,16,20,24].map(theatreFrame),[0,2,2,3,4,5,6,7]);
 assert.equal(theatreFrame(37),7);assert.equal(theatreFrame(38),0);
});

test('delivered items disperse away from people without crossing back to their original side',()=>{
 for(const width of [390,1366])for(const side of ['left','right'])for(const size of [42,74,124]){
  const height=800,people=[{x:0,y:300,width:64,height:96},{x:width-64,y:300,width:64,height:96}];
  const item={x:side==='left'?10:width-size-10,y:360,width:size,height:size*1.5};
  const p=separatedDecorPoint(width,height,item,side,people);
  assert.ok(p.x>=0&&p.x+item.width<=width&&p.y>=0&&p.y+item.height<=height);
  assert.ok(side==='left'?p.x<width/2:p.x>width/2);
  for(const owner of people){
   const gap=Math.hypot(Math.max(0,owner.x-p.x-item.width,p.x-owner.x-owner.width),Math.max(0,owner.y-p.y-item.height,p.y-owner.y-owner.height));
   assert.ok(gap>=90);
  }
 }
});
