import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyVoiceObject} from '../supabase/functions/_shared/verify-voice.mjs';
const config={secret:'test-only',accessKey:'test-only',bucket:'our-universe-photos-us',host:'https://example.invalid'};
const note={owner_id:'00000000-0000-4000-8000-000000000001',id:'00000000-0000-4000-8000-000000000002',size:123,content_type:'audio/webm'};
const correct=()=>new Response(null,{status:206,headers:{'content-length':'1','content-range':'bytes 0-0/123','content-type':'audio/webm; codecs=opus'}});
test('OSS voice verification retries a timeout and still validates the file',async()=>{
 let calls=0;const result=await verifyVoiceObject(config,note,{delay:async()=>{},fetcher:async(_url,options)=>{assert.equal(options.method,'GET');assert.equal(options.headers.Range,'bytes=0-0');if(++calls===1)throw new DOMException('timed out','TimeoutError');return correct()}});
 assert.equal(result.ok,true);assert.equal(calls,2);
});
test('repeated network failures remain unverified with an actionable reason',async()=>{
 let calls=0;const result=await verifyVoiceObject(config,note,{delay:async()=>{},fetcher:async()=>{calls++;throw new DOMException('timed out','TimeoutError')}});
 assert.equal(result.ok,false);assert.equal(result.reason,'timeout');assert.equal(calls,3);
});
test('permanent permissions, size and media mismatches never activate the recording',async()=>{
 for(const [response,reason]of[[new Response(null,{status:403}),'upstream'],[new Response(null,{headers:{'content-length':'999','content-type':'audio/webm'}}),'size'],[new Response(null,{headers:{'content-length':'123','content-type':'text/html'}}),'type']]){
  let calls=0;const result=await verifyVoiceObject(config,note,{delay:async()=>{},fetcher:async()=>{calls++;return response}});assert.equal(result.ok,false);assert.equal(result.reason,reason);assert.equal(calls,1);
 }
});
test('partial response must report the exact full file size, never the one byte transferred',async()=>{
 for(const range of [null,'bytes 0-0/999','bytes 1-1/123','bytes 0-0/*']){
  const headers={'content-length':'1','content-type':'audio/webm'};if(range)headers['content-range']=range;
  const result=await verifyVoiceObject(config,note,{fetcher:async()=>new Response(null,{status:206,headers})});assert.equal(result.ok,false);assert.equal(result.reason,'size');
 }
});
