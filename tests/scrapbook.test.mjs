import test from 'node:test';
import assert from 'node:assert/strict';
import {buildScrapbook,splitJournalText,selectedJournalPhotos} from '../src/scrapbook.ts';
const photo=(id,date='2026-12-01')=>({id,owner_id:'a',caption:'一张照片',story:'照片上的感想',taken_on:date,ready:true,created_at:'2026-12-02T00:00:00Z'});
const diary=(id,extra={})=>({id,owner_id:'a',kind:'diary',title:'给你的信',content:'今天很好',event_date:'2026-12-02',private:false,created_at:'2026-12-02T00:00:00Z',...extra});
test('photos and journals share chronology; attached photos appear with their journal rather than twice',()=>{
 const pages=buildScrapbook([diary('e',{photo_ids:['p'],journal_type:'letter'})],[photo('p'),photo('q'),photo('r',null)]);
 assert.equal(pages[0].kind,'letter');assert.equal(pages[0].photos[0].id,'p');
 assert.equal(pages.flatMap(p=>p.photos).filter(p=>p.id==='p').length,1);
 assert.equal(pages.at(-1).date,'');assert.equal(pages.find(p=>!p.date&&p.layout==='photos').photos[0].id,'r');
 assert.match(pages.find(p=>p.photos.some(p=>p.id==='q')).fullText,/照片上的感想/);
});
test('long writing and all twelve linked photos survive pagination with no lost text or duplicated photos',()=>{
 const text='慢慢记住你。💗\n'.repeat(400),photos=Array.from({length:12},(_,i)=>photo('p'+i));
 const pages=buildScrapbook([diary('e',{content:text,photo_ids:photos.map(p=>p.id)})],photos);
 assert.equal(pages.map(p=>p.text).join(''),text);
 assert.equal(pages.flatMap(p=>p.photos).length,12);
 assert.ok(splitJournalText('💗'.repeat(900)).every(part=>!part.includes('\uFFFD')));
});
test('unavailable links never remove writing; photo-only pages cannot invent or reveal private entries',()=>{
 const entries=[diary('private',{private:true,photo_ids:['missing','p']})];
 const ownerPages=buildScrapbook(entries,[photo('p')]);
 assert.equal(ownerPages[0].missingPhotos,1);assert.equal(ownerPages.find(p=>p.layout==='writing').text,'今天很好');
 const partnerPages=buildScrapbook([],[photo('p')]);
 assert.ok(partnerPages.every(page=>!page.entry&&page.kind==='photo'));
 assert.ok(!JSON.stringify(partnerPages).includes('今天很好'));
 assert.equal(buildScrapbook([],[{...photo('p'),ready:false}]).length,0);
});
test('selection deduplicates and rejects invalid IDs or more than twelve links',()=>{
 const ids=Array.from({length:13},(_,i)=>`00000000-0000-4000-8000-${String(i).padStart(12,'0')}`);
 assert.deepEqual(selectedJournalPhotos([ids[0],ids[0]]),[ids[0]]);
 assert.throws(()=>selectedJournalPhotos(ids),/12/);
 assert.throws(()=>selectedJournalPhotos(['not-a-photo']),/无效/);
});

test('each photo memory has photos on the left and its whole short story on the facing right page',()=>{
 const photos=[photo('one'),photo('two'),photo('three')];
 const pages=buildScrapbook([diary('text-only')],photos);
 for(let i=0;i<pages.length;i+=2){
  if(pages[i].layout==='photos'){
   assert.equal(pages[i].text,'');assert.equal(pages[i+1].layout,'writing');
   assert.equal(pages[i+1].photos.length,0);
   assert.equal(pages[i].fullText,pages[i+1].fullText);
   assert.equal(pages[i+1].text,pages[i+1].fullText);
  }
 }
 assert.ok(pages.some(p=>p.layout==='photos'));
});

test('overflow writing is balanced instead of leaving only a word on the next page',()=>{
 const parts=splitJournalText('字'.repeat(601),600);
 assert.equal(parts.join(''),'字'.repeat(601));
 assert.equal(parts.length,2);assert.ok(parts.every(part=>part.length>=300));
});
