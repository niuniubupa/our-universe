import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {pwaPlugin} from '../build/pwa-plugin.mjs';
import {pwaRequestStrategy,SHELL_PREFIX,RUNTIME_PREFIX} from '../pwa/policy.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),scope='https://example.test/our-universe/';
const request=(path,extra={})=>({url:new URL(path,scope).href,method:'GET',mode:'cors',headers:new Headers(),...extra});
function storage(){const buckets=new Map();return {async keys(){return [...buckets.keys()]},async delete(name){return buckets.delete(name)},async open(name){if(!buckets.has(name))buckets.set(name,new Map());const rows=buckets.get(name),key=value=>typeof value==='string'?value:value.url;return {async keys(){return [...rows.keys()].map(url=>new Request(url))},async match(value,options){const valueKey=key(value);if(!options?.ignoreSearch)return rows.get(valueKey)?.clone();const match=[...rows].find(([stored])=>stored.split('?')[0]===valueKey.split('?')[0]);return match?.[1].clone()},async put(value,response){rows.set(key(value),response.clone())},async delete(value){return rows.delete(key(value))}}}}}
async function worker(code='window.app=true'){
 const output=new Map(),plugin=pwaPlugin();plugin.configResolved({root,base:'/our-universe/'});await plugin.generateBundle.call({emitFile:file=>output.set(file.fileName,file.source)},{},{a:{type:'chunk',fileName:'assets/app.js',code},b:{type:'asset',fileName:'assets/app.css',source:'body{}'}});
 const handlers=new Map(),disk=storage(),calls={fetch:0,skip:0,claim:0},network={online:true};
 const context={URL,Request,Response,Headers,caches:disk,fetch:async input=>{calls.fetch++;if(!network.online)throw new Error('offline');const url=typeof input==='string'?input:input.url;return new Response('file:'+url,{headers:{'Content-Type':url.endsWith('.html')?'text/html':'application/javascript'}})},self:{location:{origin:'https://example.test'},clients:{claim:async()=>{calls.claim++}},skipWaiting:async()=>{calls.skip++},addEventListener:(type,handler)=>handlers.set(type,handler)}};
 vm.runInNewContext(output.get('sw.js'),context);
 async function dispatch(type,input={}){const waits=[];let response;handlers.get(type)({...input,waitUntil:promise=>waits.push(promise),respondWith:promise=>{response=promise}});if(response)response=await response;await Promise.all(waits);return response}
 return {output,disk,calls,network,dispatch};
}
test('PWA handles only its own app shell and static files, never credentials, signed media or writes',()=>{
 assert.equal(pwaRequestStrategy(request('?source=pwa',{mode:'navigate'}),scope),'navigation');assert.equal(pwaRequestStrategy(request('assets/app.js'),scope),'static');
 for(const r of [request('https://backend.test/auth/v1/token'),request('https://photos.test/couple/a/b/original'),request('assets/a.png?Signature=private'),request('sw.js'),request('pwa-version.json'),request('assets/app.js',{headers:new Headers({Authorization:'Bearer token'})}),request('assets/a.png',{method:'POST'}),request('/other-site/assets/app.js'),request('private.json')])assert.equal(pwaRequestStrategy(r,scope),'network');
});
test('generated offline manifest contains only local core files and changes with the built app',async()=>{
 const a=await worker(),source=a.output.get('sw.js');assert.ok(source.includes('/our-universe/entrance/cover-mobile-v1.webp'));assert.ok(source.includes('/our-universe/pwa/apple-touch-icon.png'));assert.ok(source.includes('APP_VERSION='));assert.ok(!source.includes('supabase.co'));assert.ok(!source.includes('/original'));const same=await worker(),changed=await worker('window.app=2');assert.equal(a.output.get('pwa-version.json'),same.output.get('pwa-version.json'));assert.notEqual(a.output.get('pwa-version.json'),changed.output.get('pwa-version.json'));
});
test('first install prepares offline navigation without activating updates automatically',async()=>{
 const w=await worker();await w.dispatch('install');assert.equal(w.calls.skip,0);await w.dispatch('activate');assert.equal(w.calls.claim,1);w.network.online=false;const before=w.calls.fetch;const page=await w.dispatch('fetch',{request:request('?source=pwa',{mode:'navigate'})});assert.match(await page.text(),/index.html/);assert.equal(w.calls.fetch,before);
 await w.dispatch('message',{data:{type:'OTHER'}});assert.equal(w.calls.skip,0);await w.dispatch('message',{data:{type:'ACTIVATE_UPDATE'}});assert.equal(w.calls.skip,1);
});
test('worker activation retains private caches and one older app version',async()=>{
 const w=await worker();for(const name of ['our-universe-previews-v1-user','our-universe-data-v1-user','other-project',SHELL_PREFIX+'old-a',SHELL_PREFIX+'old-b',RUNTIME_PREFIX+'old-a',RUNTIME_PREFIX+'old-b'])await w.disk.open(name);await w.dispatch('install');await w.dispatch('activate');const names=await w.disk.keys();for(const name of ['our-universe-previews-v1-user','our-universe-data-v1-user','other-project',SHELL_PREFIX+'old-b',RUNTIME_PREFIX+'old-b'])assert.ok(names.includes(name));assert.ok(!names.includes(SHELL_PREFIX+'old-a'));assert.ok(!names.includes(RUNTIME_PREFIX+'old-a'));
});
test('runtime assets remain available offline and private requests never enter the service-worker cache',async()=>{
 const w=await worker();await w.dispatch('install');const asset=request('assets/sprite.png');await w.dispatch('fetch',{request:asset});w.network.online=false;assert.ok(await w.dispatch('fetch',{request:asset}));const before=w.calls.fetch;assert.equal(await w.dispatch('fetch',{request:request('https://backend.test/rest/v1/entries')}),undefined);assert.equal(await w.dispatch('fetch',{request:request('https://photos.test/upload',{method:'POST'})}),undefined);assert.equal(w.calls.fetch,before);
});
test('failed core caching preserves the previous installed version',async()=>{
 const w=await worker();await w.disk.open(SHELL_PREFIX+'previous');w.network.online=false;await assert.rejects(()=>w.dispatch('install'),/offline/);assert.deepEqual(await w.disk.keys(),[SHELL_PREFIX+'previous']);
});
