import test from 'node:test';import assert from 'node:assert/strict';
import {previewContentType} from '../supabase/functions/_shared/preview-format.ts';
import {ossUploadError} from '../src/oss-upload-error.ts';
test('OSS diagnostics expose only the error code and never credential-bearing XML',()=>{
 const message=ossUploadError(403,'<Error><Code>AccessDenied</Code><Signature>secret</Signature><Message>secret</Message></Error>');
 assert.match(message,/AccessDenied/);assert.ok(!message.includes('secret'));
 assert.match(ossUploadError(403,'not XML'),/HTTP 403/);
});
test('preview policies accept actual Safari PNG output, retain old WebP clients and reject arbitrary types',()=>{
 assert.equal(previewContentType('image/png'),'image/png');
 assert.equal(previewContentType('image/webp'),'image/webp');
 assert.equal(previewContentType(undefined),'image/webp');
 for(const type of ['',null,'text/html','image/svg+xml','video/mp4'])assert.throws(()=>previewContentType(type));
});
