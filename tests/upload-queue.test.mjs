import test from 'node:test';
import assert from 'node:assert/strict';
import { runUploadQueue } from '../src/upload-queue.ts';
test('batch never exceeds two active uploads and processes each file once', async () => {
  let active=0, max=0; const processed=[];
  await runUploadQueue([1,2,3,4,5],async value=>{
    active++; max=Math.max(max,active);
    await new Promise(resolve=>setTimeout(resolve,2));
    processed.push(value); active--;
  },()=>false);
  assert.equal(max,2); assert.deepEqual(processed.sort(),[1,2,3,4,5]);
});
test('pause completes in-flight files and leaves remaining files untouched', async () => {
  let stop=false; const processed=[];
  await runUploadQueue([1,2,3,4],async value=>{
    await new Promise(resolve=>setTimeout(resolve,2));
    processed.push(value); stop=true;
  },()=>stop);
  assert.deepEqual(processed.sort(),[1,2]);
});
