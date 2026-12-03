import test from 'node:test';
import assert from 'node:assert/strict';
import {readLoginHistory,sampleLoginHistory} from '../supabase/functions/_shared/login-history.mjs';
const history=Array.from({length:1500},(_,i)=>({id:String(i).padStart(6,'0'),owner_id:'a',created_at:new Date(Date.UTC(2020,0,i+1)).toISOString()}));
test('login photo source reads beyond the newest 24 and beyond the database single-page limit',async()=>{
 const source=await readLoginHistory(async(cursor,size)=>history.filter(p=>cursor===null||p.id>cursor).slice(0,size));
 assert.equal(source.length,1500);assert.equal(source[0].id,'000000');assert.equal(source.at(-1).id,'001499');
});
test('a 71-photo library contributes all 71, and a larger library samples every era without duplicates',()=>{
 const small=history.slice(0,71),all=sampleLoginHistory(small,120,()=>.5);
 assert.equal(all.length,71);assert.equal(new Set(all.map(p=>p.id)).size,71);
 const sample=sampleLoginHistory(history,120,()=>.5);
 assert.equal(sample.length,120);assert.equal(new Set(sample.map(p=>p.id)).size,120);
 assert.ok(sample.some(p=>p.id<'000050'));assert.ok(sample.some(p=>p.id>'001450'));
 assert.deepEqual(history.map(p=>p.id),Array.from({length:1500},(_,i)=>String(i).padStart(6,'0')));
});
test('page failures fail closed rather than silently serving only a partial recent pool',async()=>{
 await assert.rejects(()=>readLoginHistory(async cursor=>{if(cursor)throw new Error('read failed');return history.slice(0,500)}),/read failed/);
});
