import test from 'node:test';
import assert from 'node:assert/strict';
import { photoError } from '../src/media-errors.ts';
test('preserves backend failure stage and actionable OSS reason', async () => {
  const message = await photoError({context:new Response(JSON.stringify({error:'确认原图失败：OSS HTTP 403，请检查读取权限'}),{status:502})},'finalize');
  assert.match(message,/确认已上传照片/); assert.match(message,/HTTP 502/); assert.match(message,/OSS HTTP 403/);
});
test('handles non-JSON gateway errors without echoing unsafe bodies', async () => {
  const message = await photoError({context:new Response('private gateway details',{status:401})},'read');
  assert.match(message,/重新登录/); assert.doesNotMatch(message,/private gateway/);
});
test('network errors identify upload stage and CORS configuration', async () => {
  assert.match(await photoError(new Error('fetch failed'),'upload'),/申请上传失败.*ALLOWED_ORIGINS/);
});
