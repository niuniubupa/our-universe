import test from 'node:test';
import assert from 'node:assert/strict';
import {fillLoginTiles,uniqueLoginPhotos,replaceLoginTile} from '../src/login-photo-selection.ts';
const photo=id=>({id:String(id),url:`https://photos.invalid/${id}.webp?signature=test`});
test('initial login wall uses each available photo once, including a pool smaller than the old 48 frames',()=>{
 for(const count of [0,1,5,24,71]){
  const pool=Array.from({length:count},(_,i)=>photo(i)),tiles=fillLoginTiles(pool,[],48,()=>0);
  assert.equal(tiles.length,Math.min(48,count));assert.equal(new Set(tiles.map(p=>p.id)).size,tiles.length);
  assert.equal(pool.length,count);
 }
});
test('refresh deduplicates both IDs and differently signed URLs without scrambling retained frames',()=>{
 const a=photo('a'),b=photo('b'),c=photo('c');
 assert.equal(uniqueLoginPhotos([a,a,{...a,id:'alias',url:a.url.replace('test','new')},b]).length,2);
 assert.deepEqual(fillLoginTiles([a,b,c],[b,b,{id:'removed',url:'removed'},a],48,()=>0).slice(0,2),[b,a]);
});
test('replacement prefers an unused unseen photo over a better-shaped previously shown photo',()=>{
 const pool=[0,1,2,3].map(photo),ratios=new Map([['2',1],['3',2]]);
 const result=replaceLoginTile(pool.slice(0,2),0,pool,new Set([0,1]),new Set(),new Set(['0','1','2']),ratios,1,()=>0);
 assert.equal(result.tiles[0].id,'3');assert.equal(new Set(result.tiles.map(p=>p.id)).size,2);
});
test('small pools swap only off-screen photos; an all-visible pool holds its frame instead of duplicating',()=>{
 const pool=[0,1,2].map(photo);
 const result=replaceLoginTile(pool,0,pool,new Set([0,1]),new Set(),new Set(),new Map(),1,()=>0);
 assert.deepEqual(result.tiles.map(p=>p.id),['2','1','0']);
 assert.equal(replaceLoginTile(pool,0,pool,new Set([0,1,2]),new Set(),new Set(),new Map(),1),null);
});
test('outgoing crossfade images remain reserved and cannot be reused by another visible tile',()=>{
 const pool=[0,1,2].map(photo);
 assert.equal(replaceLoginTile(pool.slice(0,2),1,pool,new Set([0,1]),new Set(['2']),new Set(),new Map(),1),null);
});
