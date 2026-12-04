import test from 'node:test';
import assert from 'node:assert/strict';
import {cachedPreviewRead} from '../src/cached-preview-read.ts';
import {PreviewWarmupQueue,canWarmPreviews,adjacentJournalPhotoIds} from '../src/preview-preload.ts';
const tick=()=>new Promise(resolve=>setTimeout(resolve,5));
test('cache-first reads sign only missing photos and never sign a complete hit',async()=>{
 const requests=[];const cached=async id=>id==='a'?'cached-a':undefined;
 const sign=async ids=>{requests.push(ids);return {urls:Object.fromEntries(ids.map(id=>[id,'signed-'+id]))}};
 assert.deepEqual(await cachedPreviewRead(['a','a'],cached,sign,()=>true),{urls:{a:'cached-a'}});assert.equal(requests.length,0);
 assert.deepEqual(await cachedPreviewRead(['a','b','b'],cached,sign,()=>true),{urls:{a:'cached-a',b:'signed-b'}});assert.deepEqual(requests,[['b']]);
});
test('account changes during cache lookup or signing cannot return prior account sources',async()=>{
 let current=true;
 await assert.rejects(()=>cachedPreviewRead(['a'],async()=>{current=false;return 'old'},async()=>assert.fail('must not sign'),()=>current),/账号已变化/);
 current=true;await assert.rejects(()=>cachedPreviewRead(['a'],async()=>undefined,async()=>{current=false;return {urls:{a:'old'}}},()=>current),/账号已变化/);
});
test('prefetch shares a serial queue and caps thumbnails and large previews separately',async()=>{
 const signed=[],loaded=[];let active=0,peak=0;
 const queue=new PreviewWarmupQueue({delay:0,read:async(ids,full)=>{signed.push({ids,full});return {urls:Object.fromEntries(ids.map(id=>[id,id]))}},load:async url=>{active++;peak=Math.max(peak,active);loaded.push(url);await tick();active--}});
 queue.schedule(Array.from({length:20},(_,i)=>String(i)),false,()=>true);queue.schedule(['a','b','c'],true,()=>true);await tick();await queue.flush();
 assert.equal(signed[0].ids.length,12);assert.equal(signed[1].ids.length,2);assert.equal(peak,1);assert.equal(loaded.length,14);
});
test('cancelled, hidden, slow and data-saving preloads stop before further downloads',async()=>{
 assert.equal(canWarmPreviews(true),false);assert.equal(canWarmPreviews(false,{saveData:true}),false);assert.equal(canWarmPreviews(false,{effectiveType:'2g'}),false);assert.equal(canWarmPreviews(false,{effectiveType:'4g'}),true);
 let signs=0,downloads=0,stop;const queue=new PreviewWarmupQueue({delay:0,read:async ids=>{signs++;return {urls:Object.fromEntries(ids.map(id=>[id,id]))}},load:async()=>{downloads++;stop?.()}});
 queue.schedule(['cancel'],false,()=>true)();queue.schedule(['hidden'],false,()=>false);
 stop=queue.schedule(['a','b'],false,()=>true);await tick();await queue.flush();assert.equal(signs,1);assert.equal(downloads,1);
});
test('journal warms only the next and previous spread, deduplicating shared photos',()=>{
 const pages=Array.from({length:12},(_,i)=>({photos:[{id:String(i)},{id:'shared'}]}));
 assert.deepEqual(adjacentJournalPhotoIds(pages,4),['6','shared','7','2','3']);assert.deepEqual(adjacentJournalPhotoIds(pages,0),['2','shared','3']);
});
