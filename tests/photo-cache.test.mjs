import test from 'node:test';
import assert from 'node:assert/strict';
import {PhotoPreviewCache,SignedPreviewCache,previewKey} from '../src/photo-cache.ts';

const source=(id='abc',sig='one')=>`https://our-universe-photos-us.oss-cn-shanghai.aliyuncs.com/couple/aaaa/${id}/preview?Signature=${sig}&Expires=9999999999`;
function storage(){
 const buckets=new Map();
 return {async keys(){return [...buckets.keys()]},async delete(key){return buckets.delete(key)},async open(name){if(!buckets.has(name))buckets.set(name,new Map());const rows=buckets.get(name);const key=value=>typeof value==='string'?value:value.url;return {async match(request){return rows.get(key(request))?.clone()},async put(request,response){rows.set(key(request),response.clone())},async delete(request){return rows.delete(key(request))},async keys(){return [...rows.keys()].map(url=>new Request(url))}}}};
}
function setup(options={}){let calls=0,created=0;const revoked=[];const opts={storage:storage(),fetcher:async()=>{calls++;return new Response('photo',{headers:{'Content-Type':'image/webp'}})},createURL:()=>`blob:photo-${++created}`,revokeURL:url=>revoked.push(url),...options};return {cache:new PhotoPreviewCache(opts),options:opts,revoked,calls:()=>calls};}

test('previews deduplicate downloads and persist across reloads despite changed signatures',async()=>{
 const s=setup();s.cache.setOwner('a');
 const [a,b]=await Promise.all([s.cache.get(source()),s.cache.get(source())]);assert.equal(a,b);assert.equal(s.calls(),1);
 assert.equal(await s.cache.get(source('abc','new')),a);await s.cache.flush();
 const reload=new PhotoPreviewCache(s.options);reload.setOwner('a');assert.match(await reload.get(source('abc','again')),/^blob:/);assert.equal(s.calls(),1);
 const other=new PhotoPreviewCache(s.options);other.setOwner('b');await other.get(source());assert.equal(s.calls(),2,'Account cache is isolated');
});
test('logout revokes blobs, purges persisted photos and prevents late writes',async()=>{
 let finish;const s=setup();s.cache.setOwner('a');await s.cache.get(source());await s.cache.flush();
 const pending=setup({storage:s.options.storage,fetcher:()=>new Promise(resolve=>{finish=resolve})});pending.cache.setOwner('a');const work=pending.cache.get(source('def'));await new Promise(resolve=>setTimeout(resolve,0));
 pending.cache.setOwner(null);finish(new Response('late',{headers:{'Content-Type':'image/webp'}}));assert.equal(await work,'');await pending.cache.flush();
 assert.deepEqual(await s.options.storage.keys(),[]);
 s.cache.setOwner(null);assert.equal(s.revoked.length,1);await s.cache.flush();assert.equal(await s.cache.get(source()),source());
});
test('persistent cache has age, entry and byte limits; failures fall back to the signed image',async()=>{
 let now=1000;const s=setup({now:()=>now,maxEntries:2,maxBytes:12});s.cache.setOwner('a');
 await s.cache.get(source('a'));await s.cache.get(source('b'));await s.cache.get(source('c'));await s.cache.flush();
 const bucket=await s.options.storage.open((await s.options.storage.keys())[0]);assert.equal((await bucket.keys()).length,2);
 now+=8*86400000;const reload=new PhotoPreviewCache(s.options);reload.setOwner('a');await reload.get(source('b'));assert.equal(s.calls(),4);
 const fail=setup({fetcher:async()=>{throw new Error('CORS')}});fail.cache.setOwner('a');assert.equal(await fail.cache.get(source()),source());
 assert.equal(previewKey(source().replace('/preview?','/original?')),null);assert.equal(previewKey('https://untrusted.invalid/test'),null);
});
test('signed preview requests share overlapping batches, expire safely and reset on account changes',async()=>{
 let now=1000000,calls=[];const cache=new SignedPreviewCache(()=>now);cache.setOwner('a');
 const loader=async ids=>{calls.push(ids);return {urls:Object.fromEntries(ids.map(id=>[id,source(id)+`&Expires=${(now+300000)/1000}`]))}};
 // Supply one expiry parameter, matching the OSS signer.
 const sign=async ids=>{const r=await loader(ids);for(const id of ids)r.urls[id]=r.urls[id].replace('Expires=9999999999&','');return r};
 await Promise.all([cache.read(['a','b'],sign),cache.read(['b','c'],sign)]);assert.deepEqual(calls,[['a','b'],['c']]);
 await cache.read(['a'],sign);assert.equal(calls.length,2);now+=241000;await cache.read(['a'],sign);assert.equal(calls.length,3);
 cache.setOwner('b');await cache.read(['a'],sign);assert.equal(calls.length,4);
});

test('clearing while a mounted view reloads cannot reuse the old persistent bytes',async()=>{
 const s=setup();s.cache.setOwner('a');await s.cache.get(source());await s.cache.flush();
 let reload;s.cache.subscribe(()=>{reload=s.cache.get(source())});await s.cache.clear();await reload;
 assert.equal(s.calls(),2,'Fresh download waits until the old disk cache is removed');await s.cache.flush();
});
test('cache downloads use at most four concurrent requests',async()=>{
 let active=0,peak=0;const s=setup({fetcher:async()=>{active++;peak=Math.max(peak,active);await new Promise(resolve=>setTimeout(resolve,2));active--;return new Response('photo',{headers:{'Content-Type':'image/webp'}})}});s.cache.setOwner('a');
 await Promise.all(Array.from({length:20},(_,i)=>s.cache.get(source(i.toString(16)))));assert.equal(peak,4);await s.cache.flush();
});

test('LRU frees unmounted previews without revoking pinned photos or mixing thumbnail variants',async()=>{
 const s=setup({maxMemoryEntries:2});s.cache.setOwner('a');const release=s.cache.retain(source('a'));
 const a=await s.cache.get(source('a')),b=await s.cache.get(source('b'));await s.cache.get(source('c'));
 assert.ok(!s.revoked.includes(a));assert.ok(s.revoked.includes(b));
 release();await s.cache.get(source('d'));assert.ok(s.revoked.includes(a));
 const thumb=source('a')+'&x-oss-process='+encodeURIComponent('image/resize,m_lfit,w_480,h_480/format,webp');assert.notEqual(previewKey(thumb),previewKey(source('a')));
 assert.equal(previewKey(thumb.replace('w_480','w_999')),null);
});

test('fast scrolling cancels queued downloads for images that have already unmounted',async()=>{
 let finish;const calls=[];const s=setup({concurrency:1,fetcher:async url=>{calls.push(url);if(calls.length===1)await new Promise(resolve=>{finish=resolve});return new Response('photo',{headers:{'Content-Type':'image/webp'}})}});s.cache.setOwner('a');
 const first=s.cache.get(source('a'));await new Promise(resolve=>setTimeout(resolve,0));
 const release=s.cache.retain(source('b')),second=s.cache.get(source('b'));release();finish();await first;await second;
 assert.equal(calls.length,1);await s.cache.flush();
});

test('fresh login preserves only the returning account cache, without allowing anonymous reads',async()=>{
 const s=setup();s.cache.setOwner('a');await s.cache.get(source());await s.cache.flush();
 const returning=new PhotoPreviewCache(s.options);
 assert.equal(await returning.get(source()),source(),'No cached private blob before login');
 assert.equal(s.calls(),1);
 // Another account left on disk must not survive the verified account selection.
 await s.options.storage.open('our-universe-previews-v1-other');
 returning.setOwner('a');await returning.get(source('abc','new-login'));await returning.flush();
 assert.equal(s.calls(),1,'Same account reuses its persisted preview after a fresh login');
 assert.deepEqual(await s.options.storage.keys(),['our-universe-previews-v1-a']);
 returning.setOwner('b');await returning.flush();
 assert.deepEqual(await s.options.storage.keys(),[],'Explicit account switch clears prior previews');
 returning.setOwner(null);await returning.flush();
 assert.deepEqual(await s.options.storage.keys(),[]);
});

test('photo ID lookup hits persisted bytes before requesting a fresh signature',async()=>{
 const s=setup();const thumb=source('abc')+'&x-oss-process='+encodeURIComponent('image/resize,m_lfit,w_480,h_480/format,webp');
 s.cache.setOwner('a');await s.cache.get(thumb);await s.cache.flush();
 const reload=new PhotoPreviewCache(s.options);reload.setOwner('a');
 const cached=await reload.cachedSource('abc',true);assert.ok(cached);assert.equal(new URL(cached).searchParams.get('Signature'),null);
 assert.equal(previewKey(cached),previewKey(thumb));assert.match(await reload.get(cached),/^blob:/);assert.equal(s.calls(),1);
 assert.equal(await reload.cachedSource('abc',false),undefined);
});
test('expired cache entries and anonymous lookups do not return private data',async()=>{
 let now=1000;const s=setup({now:()=>now});s.cache.setOwner('a');await s.cache.get(source());await s.cache.flush();now+=8*86400000;
 const reload=new PhotoPreviewCache(s.options);assert.equal(await reload.cachedSource('abc',false),undefined);
 reload.setOwner('a');assert.equal(await reload.cachedSource('abc',false),undefined);
});
test('thumbnail and full caches have independent budgets and clear only their own buckets',async()=>{
 const s=setup();s.cache.setOwner('a');await s.cache.get(source('aaa'));await s.cache.flush();
 const large=new PhotoPreviewCache({...s.options,prefix:'our-universe-full-previews-v1-',maxEntries:2,maxBytes:12,maxMemoryEntries:1});large.setOwner('a');
 await large.get(source('bbb'));await large.get(source('ccc'));await large.get(source('ddd'));await large.flush();
 const bucket=await s.options.storage.open('our-universe-full-previews-v1-a');assert.equal((await bucket.keys()).length,2);
 assert.ok(await s.cache.cachedSource('aaa',false));await large.clear();
 assert.deepEqual(await s.options.storage.keys(),['our-universe-previews-v1-a']);assert.equal(await large.cachedSource('ddd',false),undefined);
});
test('unsigned sources get a signed fallback when pinned images occupy the memory budget',async()=>{
 let fallbacks=0;const s=setup({maxMemoryEntries:1,fallback:async url=>{fallbacks++;return url+'?Signature=renewed'}});s.cache.setOwner('a');
 const release=s.cache.retain(source('aaa'));await s.cache.get(source('aaa'));
 const unsigned=source('bbb').split('?')[0];assert.match(await s.cache.get(unsigned),/Signature=renewed/);assert.equal(fallbacks,1);release();await s.cache.flush();
});

test('cache ID lookup recovers from browser eviction and never leaks a late fallback across accounts',async()=>{
 const s=setup();s.cache.setOwner('a');await s.cache.get(source());await s.cache.flush();
 const reload=new PhotoPreviewCache(s.options);reload.setOwner('a');assert.ok(await reload.cachedSource('abc',false));
 const bucket=await s.options.storage.open('our-universe-previews-v1-a');await bucket.delete(previewKey(source()));assert.equal(await reload.cachedSource('abc',false),undefined);
 let finish;const pending=setup({maxMemoryBytes:1,fallback:()=>new Promise(resolve=>{finish=resolve})});pending.cache.setOwner('a');
 const work=pending.cache.get(source());while(!finish)await new Promise(resolve=>setTimeout(resolve,0));pending.cache.setOwner('b');finish('old-signed-source');
 assert.equal(await work,'');await pending.cache.flush();
});

test('approved login thumbnails are reused after login without another download, but private bytes stay inaccessible anonymously',async()=>{
 const s=setup(),publicCache=new PhotoPreviewCache({...s.options,prefix:'our-universe-login-previews-v1-'});publicCache.setOwner('public');
 const thumb=source('abc')+'&x-oss-process='+encodeURIComponent('image/resize,m_lfit,w_480,h_480/format,webp');await publicCache.get(thumb);await publicCache.flush();
 const privateCache=new PhotoPreviewCache({...s.options,readThrough:url=>publicCache.cachedResponse(url)});
 assert.equal(await privateCache.get(thumb),thumb);assert.equal(await privateCache.cachedSource('abc'),undefined);
 privateCache.setOwner('a');assert.match(await privateCache.get(thumb),/^blob:/);await privateCache.flush();assert.equal(s.calls(),1);
 privateCache.setOwner(null);await privateCache.flush();assert.equal(await privateCache.cachedSource('abc'),undefined);assert.ok(await publicCache.cachedSource('abc'));
});
