import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { sign, objectKey, uploadPolicy, signedRead } from '../supabase/functions/_shared/oss.mjs';

const config = { accessKey:'test-id', secret:'test-secret', bucket:'test-bucket', host:'https://test-bucket.oss-cn-shanghai.aliyuncs.com' };
test('HMAC matches independent Node implementation and official SHA1 vector', async () => {
  assert.equal(await sign('key','The quick brown fox jumps over the lazy dog'), '3nybhbi3iqa8ino29wqQcBydtNk=');
});
test('signed download binds HTTP method, bucket, object and expiry', async () => {
  const url = new URL(await signedRead(config, 'couple/test/original', 'GET', 0));
  assert.equal(url.searchParams.get('Expires'), '300');
  assert.equal(url.searchParams.get('Signature'), createHmac('sha1',config.secret).update('GET\n\n\n300\n/test-bucket/couple/test/original').digest('base64'));
  assert.notEqual(url.searchParams.get('Signature'), new URL(await signedRead(config,'couple/test/original','HEAD',0)).searchParams.get('Signature'));
});
test('upload policy restricts exact object, bytes, type, expiry and Standard storage', async () => {
  const result = await uploadPolicy(config,'couple/test/preview','image/webp',1024,0);
  const policy = JSON.parse(Buffer.from(result.fields.policy,'base64').toString());
  assert.equal(policy.expiration,'1970-01-01T00:02:00.000Z');
  assert.deepEqual(policy.conditions.slice(1,5), [['eq','$key','couple/test/preview'],['eq','$Content-Type','image/webp'],['content-length-range',1,1024],['eq','$x-oss-storage-class','Standard']]);
  assert.equal(result.fields.Signature,createHmac('sha1',config.secret).update(result.fields.policy).digest('base64'));
});
test('object paths reject traversal and unrecognized variants', () => {
  const id='c6d2bdb4-9782-41a1-aeec-7135c98019b2';
  assert.equal(objectKey(id,id,'preview'),`couple/${id}/${id}/preview`);
  assert.throws(() => objectKey('../secret',id,'preview'));
  assert.throws(() => objectKey(id,id,'../../original'));
});

test('thumbnail processing is part of the signed resource, never appended after signing',async()=>{
 const process='image/resize,m_lfit,w_480,h_480/format,webp',key='couple/test/preview';
 const url=new URL(await signedRead(config,key,'GET',0,300,process));assert.equal(url.searchParams.get('x-oss-process'),process);
 assert.equal(url.searchParams.get('Signature'),createHmac('sha1',config.secret).update(`GET\n\n\n300\n/test-bucket/${key}?x-oss-process=${process}`).digest('base64'));
 assert.notEqual(url.searchParams.get('Signature'),new URL(await signedRead(config,key,'GET',0)).searchParams.get('Signature'));
});
