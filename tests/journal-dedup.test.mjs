import test from 'node:test';
import assert from 'node:assert/strict';
import {photoMemoryText,uniqueJournalVoices,journalVoicesForPhotos} from '../src/journal-dedup.ts';
import {buildScrapbook} from '../src/scrapbook.ts';
const photo=(id,story,date='2026-12-03')=>({id,owner_id:'a',caption:'照片'+id,story,taken_on:date,ready:true,created_at:'2026-12-03T00:00:00Z'});
const note=(id,photo_id,extra={})=>({id,photo_id,owner_id:'a',size:100,duration:5,content_type:'audio/webm',...extra});
test('repeated stories appear once in each photo group, preserving later groups and distinct text',()=>{
 const photos=[photo('a','同一句话'),photo('b','同一句话\r\n'),photo('c','另一段感想'),photo('d','同一句话'),photo('e','次日的故事','2026-12-04'),photo('f','同一句话','2026-12-04')];
 const pages=buildScrapbook([],photos),text=pages.filter(p=>p.layout==='writing').map(p=>p.text).join('\n');
 assert.equal(text.split('同一句话').length-1,3);assert.ok(text.includes('另一段感想'));assert.equal(pages.flatMap(p=>p.photos).length,6);
 assert.equal(photoMemoryText([{caption:'相同标题'},{caption:'相同标题'}]),'相同标题');
 assert.ok(photoMemoryText([photo('1','第一行\n第二行'),photo('2','第一行\n第三行')]).includes('第三行'));
});
test('voice dedup compares contents, preserves different recordings with identical metadata, and limits parallel reads',async()=>{
 const notes=[note('a','1'),note('b','2'),note('c','3'),note('d','4',{size:101})],dates=new Map(notes.map(n=>[n.photo_id,'2026-12-03']));
 let active=0,peak=0;const reads=[];
 const retained=await uniqueJournalVoices(notes,dates,async n=>{reads.push(n.id);peak=Math.max(peak,++active);await new Promise(resolve=>setTimeout(resolve,5));active--;return n.id==='c'?'different':'same'});
 assert.deepEqual(retained.map(n=>n.id),['a','c','d']);assert.deepEqual(reads.sort(),['a','b','c']);assert.ok(peak<=2);
});
test('failed voice verification keeps every recording; separate days and authors are never merged',async()=>{
 const notes=[note('a','1'),note('b','2'),note('c','3'),note('d','4',{owner_id:'b'})],dates=new Map([['1','2026-12-03'],['2','2026-12-03'],['3','2026-12-04'],['4','2026-12-03']]);
 const failed=await uniqueJournalVoices(notes,dates,async()=>{throw new Error('offline')});assert.equal(failed.length,4);
 const verified=await uniqueJournalVoices(notes,dates,async()=>'same');assert.deepEqual(verified.map(n=>n.id),['a','c','d']);
});

test('seven same-day photos keep their common story and recording in all three groups without repeated buttons',()=>{
 const photos=Array.from({length:7},(_,i)=>photo(String(i),'共同的回忆'));
 const pages=buildScrapbook([],photos),writing=pages.filter(p=>p.layout==='writing');
 assert.equal(writing.length,3);
 assert.deepEqual(pages.filter(p=>p.layout==='photos').map(p=>p.photos.length),[3,3,1]);
 const recording=note('shared-voice','0'),aliases=new Map(photos.map(p=>[p.id,recording]));
 for(const page of writing){
  assert.equal(page.text.split('共同的回忆').length-1,1);
  assert.equal(journalVoicesForPhotos(page.allPhotos.map(p=>p.id),aliases).length,1);
 }
 const different=note('different-voice','2');aliases.set('2',different);
 assert.deepEqual(journalVoicesForPhotos(['0','1','2'],aliases).map(n=>n.id),['shared-voice','different-voice']);
 assert.equal(journalVoicesForPhotos(['missing'],aliases).length,0);
});
