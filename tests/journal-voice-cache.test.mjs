import test from 'node:test';
import assert from 'node:assert/strict';
import {JournalVoiceCache,journalVoiceIdentity} from '../src/journal-voice-cache.ts';
const photo=(id,extra={})=>({id,owner_id:'a',taken_on:'2026-12-03',ready:true,...extra});
test('voice group identities survive rerenders, reorder and duplicated spread photos',()=>{
 assert.equal(journalVoiceIdentity([photo('b'),photo('a'),photo('a')]),journalVoiceIdentity([photo('a'),photo('b')]));
 assert.notEqual(journalVoiceIdentity([photo('a')]),journalVoiceIdentity([photo('a',{taken_on:'2026-12-04'})]));
 assert.notEqual(journalVoiceIdentity([photo('a')]),journalVoiceIdentity([photo('a',{owner_id:'b'})]));
 assert.equal(journalVoiceIdentity([photo('a',{ready:false})]),'[]');
});
test('visible and prefetched voice groups share one request and return synchronously on revisits',async()=>{
 let calls=0,finish;const cache=new JournalVoiceCache(()=>{calls++;return new Promise(resolve=>{finish=resolve})});
 const prefetch=cache.read('next'),visible=cache.read('next');assert.equal(prefetch,visible);assert.equal(cache.peek('next'),undefined);
 await Promise.resolve();const notes=new Map([['photo',{id:'voice'}]]);finish(notes);await visible;
 assert.equal(cache.peek('next'),notes);assert.equal(await cache.read('next'),notes);assert.equal(calls,1);
});
test('empty voice groups remain cached and failed metadata queries can retry',async()=>{
 let calls=0;const cache=new JournalVoiceCache(async key=>{calls++;if(key==='failure'&&calls===2)throw new Error('offline');return new Map()});
 await cache.read('empty');assert.ok(cache.peek('empty'));await cache.read('empty');assert.equal(calls,1);
 await assert.rejects(()=>cache.read('failure'),/offline/);await cache.read('failure');assert.equal(calls,3);
});
test('voice edits and account teardown abort pending groups and prevent stale completions',async()=>{
 let finish,signal;const cache=new JournalVoiceCache((_key,s)=>{signal=s;return new Promise(resolve=>{finish=resolve})});
 const stale=cache.read('same');await Promise.resolve();cache.clear();assert.equal(signal.aborted,true);
 const fresh=cache.read('same');finish('old');await assert.rejects(()=>stale,/cancelled/);assert.equal(cache.peek('same'),undefined);
 await Promise.resolve();finish('new');assert.equal(await fresh,'new');assert.equal(cache.peek('same'),'new');
});
test('voice metadata cache evicts old groups while preserving recently read pages',async()=>{
 const cache=new JournalVoiceCache(async key=>key,2);await cache.read('a');await cache.read('b');cache.peek('a');await cache.read('c');
 assert.equal(cache.peek('a'),'a');assert.equal(cache.peek('b'),undefined);assert.equal(cache.peek('c'),'c');
});
