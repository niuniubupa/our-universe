import test from 'node:test';
import assert from 'node:assert/strict';
import {AccountDataCache} from '../src/account-data-cache.ts';
import {PreviewSources,cachedFirst} from '../src/preview-sources.ts';
import {LimitedTasks} from '../src/limited-tasks.ts';
function storage(){const buckets=new Map();return {async keys(){return [...buckets.keys()]},async delete(name){return buckets.delete(name)},async open(name){if(!buckets.has(name))buckets.set(name,new Map());const rows=buckets.get(name),key=v=>typeof v==='string'?v:v.url;return {async keys(){return [...rows.keys()].map(url=>new Request(url))},async match(k){return rows.get(key(k))?.clone()},async put(k,r){rows.set(key(k),r.clone())},async delete(k){return rows.delete(key(k))}}}}}
test('home directory snapshot survives reload only for the verified same account',async()=>{
 const disk=storage(),a=new AccountDataCache(disk);a.setOwner('a');await a.put('home-media',[{id:'one'}]);
 const revisit=new AccountDataCache(disk);assert.equal(await revisit.get('home-media'),undefined);revisit.setOwner('a');assert.deepEqual(await revisit.get('home-media'),[{id:'one'}]);
 revisit.setOwner('b');assert.equal(await revisit.get('home-media'),undefined);await revisit.flush();assert.ok(!(await disk.keys()).includes('our-universe-data-v1-a'));
});
test('manual clear and logout remove directory snapshots and oversized snapshots are skipped',async()=>{
 const disk=storage(),cache=new AccountDataCache(disk);cache.setOwner('a');await cache.put('home-media',[{id:'one'}]);await cache.clear();assert.equal(await cache.get('home-media'),undefined);assert.deepEqual(await disk.keys(),['our-universe-data-v1-a']);
 await cache.put('huge','x'.repeat(300001));assert.equal(await cache.get('huge'),undefined);await cache.put('small',1);cache.setOwner(null);await cache.flush();assert.equal(await cache.get('small'),undefined);assert.deepEqual(await disk.keys(),[]);
});
test('stale directory entries are not reused and a failed browser cache never blocks the app',async()=>{
 const disk=storage(),cache=new AccountDataCache(disk);cache.setOwner('a');await cache.flush();const bucket=await disk.open('our-universe-data-v1-a');await bucket.put('https://our-universe.invalid/data/home-media',new Response('[]',{headers:{'X-Cached-At':String(Date.now()-700000)}}));assert.equal(await cache.get('home-media'),undefined);
 const unavailable=new AccountDataCache();unavailable.setOwner('a');await unavailable.put('home',[]);assert.deepEqual(await unavailable.get('home'),[]);
});
test('source registry allows synchronous first render after warmup and clears on logout or account change',()=>{
 const index=new PreviewSources();index.remember({a:'private'});assert.equal(index.get('a'),undefined);index.setOwner('a');index.remember({p:'small'});index.remember({p:'large'},true);assert.equal(index.get('p'),'small');assert.equal(index.get('p',true),'large');index.setOwner('a');assert.equal(index.get('p'),'small');index.setOwner('b');assert.equal(index.get('p'),undefined);index.remember({p:'new'});index.clear();assert.equal(index.get('p'),undefined);
 assert.deepEqual(cachedFirst([{id:1,hit:false},{id:2,hit:true},{id:3,hit:true},{id:4,hit:false}],p=>p.hit).map(p=>p.id),[2,3,1,4]);
});
test('login image loading limits work to two concurrent tasks and visible images take queue priority',async()=>{
 const lane=new LimitedTasks(2),order=[],finish=[];let active=0,peak=0;
 const job=(id,urgent=false)=>lane.run(async()=>{order.push(id);active++;peak=Math.max(peak,active);await new Promise(r=>finish.push(r));active--;return id},urgent);
 const a=job('a'),b=job('b'),background=job('background'),visible=job('visible',true);assert.deepEqual(order,['a','b']);finish.shift()();await a;await Promise.resolve();assert.equal(order[2],'visible');finish.shift()();await b;await Promise.resolve();assert.equal(order[3],'background');while(finish.length)finish.shift()();await Promise.all([visible,background]);assert.equal(peak,2);
});

test('login can reuse only exact thumbnails freshly approved by the public gallery',async()=>{
 const {ApprovedPreviewReuse}=await import('../src/approved-preview-reuse.ts');const {PhotoPreviewCache}=await import('../src/photo-cache.ts');
 const disk=storage();let now=10000,downloads=0;const source=id=>'https://our-universe-photos-us.oss-cn-shanghai.aliyuncs.com/couple/aaaa/'+id+'/preview?Signature=test&x-oss-process='+encodeURIComponent('image/resize,m_lfit,w_480,h_480/format,webp');
 const privateCache=new PhotoPreviewCache({storage:disk,now:()=>now,fetcher:async()=>{downloads++;return new Response('photo',{headers:{'Content-Type':'image/webp'}})},createURL:()=> 'blob:photo',revokeURL:()=>{}});privateCache.setOwner('verified-account');await privateCache.get(source('aaa'));await privateCache.get(source('bbb'));await privateCache.flush();
 const reuse=new ApprovedPreviewReuse(disk,()=>now);assert.equal(await reuse.match(source('aaa')),undefined);reuse.allow([source('aaa')]);assert.ok(await reuse.match(source('aaa')));assert.equal(await reuse.match(source('bbb')),undefined);assert.equal(await reuse.match(source('aaa').split('?')[0]),undefined);
 const publicCache=new PhotoPreviewCache({storage:disk,prefix:'our-universe-login-previews-v1-',now:()=>now,readThrough:url=>reuse.match(url),fetcher:async()=>{downloads++;return new Response('new',{headers:{'Content-Type':'image/webp'}})},createURL:()=> 'blob:public',revokeURL:()=>{}});publicCache.setOwner('public');await publicCache.get(source('aaa'));assert.equal(downloads,2,'The approved picture was copied locally, not downloaded again');
 reuse.allow([]);assert.equal(await reuse.match(source('aaa')),undefined);reuse.allow([source('aaa')]);now+=180001;assert.equal(await reuse.match(source('aaa')),undefined,'Old gallery approval cannot reopen private bytes');
});
