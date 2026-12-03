import test from 'node:test';
import assert from 'node:assert/strict';
import {LatestReadGate} from '../src/latest-read.ts';
import {openSignedDownload} from '../src/signed-download.ts';
import {photoEditChanged} from '../src/photo-edit-draft.ts';
import {shanghaiCalendarDate} from '../src/calendar-date.ts';
import {retainedPhotoIndex} from '../src/viewer-selection.ts';
import {planProgress} from '../src/plan-layout.ts';
import {buildScrapbook} from '../src/scrapbook.ts';
test('late data cannot overwrite newer reads, even after logout and logging back into the same account',()=>{
 const gate=new LatestReadGate();gate.setOwner('a');
 const old=gate.begin('photos'),entries=gate.begin('entries'),latest=gate.begin('photos');
 assert.equal(gate.current(old),false);assert.equal(gate.current(latest),true);assert.equal(gate.current(entries),true);
 gate.setOwner(undefined);gate.setOwner('a');assert.equal(gate.current(latest),false);
 const reconnected=gate.begin('photos');gate.setOwner('a');assert.equal(gate.current(reconnected),true);
 gate.invalidate();assert.equal(gate.current(reconnected),false);
});
test('download window opens before asynchronous URL lookup and is detached from its opener',async()=>{
 const steps=[],popup={opener:{},closed:false,location:{replace:url=>steps.push(url)},close:()=>steps.push('closed')};
 await openSignedDownload(async()=>{steps.push('request');assert.equal(popup.opener,null);return 'https://photos.invalid/original'},()=>{steps.push('open');return popup});
 assert.deepEqual(steps,['open','request','https://photos.invalid/original']);
});
test('blocked downloads and failed signing report failure without leaving empty windows',async()=>{
 let requested=false,closed=false;
 await assert.rejects(()=>openSignedDownload(async()=>{requested=true;return ''},()=>null),/拦截/);assert.equal(requested,false);
 const popup={opener:{},closed:false,location:{replace:()=>assert.fail('must not navigate')},close:()=>{closed=true}};
 await assert.rejects(()=>openSignedDownload(async()=>{throw new Error('network failure')},()=>popup),/network failure/);assert.equal(closed,true);
 await assert.rejects(()=>openSignedDownload(async()=>'javascript:alert(1)',()=>popup),/无效/);
});
test('photo editing detects unsaved metadata and recorded or deleted voice while respecting uploader-only visibility',()=>{
 const photo={caption:'我们',taken_on:'2026-12-03',story:'这一天',province_code:null,login_visible:true};
 const form=new FormData();for(const[k,v]of Object.entries({caption:'我们',taken_on:'2026-12-03',story:'这一天',province_code:'320000',login_visible:'on'}))form.set(k,v);
 assert.equal(photoEditChanged(photo,form,true,false),false);
 assert.equal(photoEditChanged(photo,form,true,true),true);
 form.set('story','新感想');assert.equal(photoEditChanged(photo,form,true,false),true);
 form.set('story','这一天');form.delete('login_visible');
 assert.equal(photoEditChanged(photo,form,true,false),true);assert.equal(photoEditChanged(photo,form,false,false),false);
});
test('late evening UTC timestamps display and count progress on the Shanghai calendar day',()=>{
 assert.equal(shanghaiCalendarDate('2026-12-01T17:30:00Z'),'2026-12-02');
 assert.equal(shanghaiCalendarDate('invalid'),'');
 const entry={id:'e',kind:'diary',title:'夜里的信',content:'今天',created_at:'2026-12-01T17:30:00Z'};
 assert.equal(buildScrapbook([entry],[])[0].date,'2026-12-02');
 assert.equal(planProgress({...entry,event_date:'2026-12-03'},'2026-12-02'),0);
});
test('album refresh preserves the actual viewed photo after reorder and closes a removed photo',()=>{
 assert.equal(retainedPhotoIndex('b',[{id:'new'},{id:'a'},{id:'b'}]),2);
 assert.equal(retainedPhotoIndex('b',[{id:'b'}]),0);
 assert.equal(retainedPhotoIndex('b',[{id:'a'}]),null);
 assert.equal(retainedPhotoIndex(undefined,[{id:'a'}]),undefined);
});
