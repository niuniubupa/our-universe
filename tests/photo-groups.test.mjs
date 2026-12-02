import test from 'node:test';
import assert from 'node:assert/strict';
import { groupPhotosByDate } from '../src/photo-groups.ts';
test('groups capture dates newest first, puts undated last and preserves viewer indexes',()=>{
  const photos=[
    {taken_on:null,created_at:'2026-12-01T01:00:00Z'},
    {taken_on:'2026-07-09',created_at:'2026-12-01T02:00:00Z'},
    {taken_on:'2026-09-07',created_at:'2026-11-01T00:00:00Z'},
    {taken_on:'2026-07-09',created_at:'2026-12-01T03:00:00Z'},
    {created_at:'2026-12-01T04:00:00Z'},
  ];
  const groups=groupPhotosByDate(photos);
  assert.deepEqual(groups.map(g=>g.date),['2026-09-07','2026-07-09','']);
  assert.deepEqual(groups.map(g=>g.items.map(i=>i.index)),[[2],[3,1],[4,0]]);
  assert.equal(photos[0].taken_on,null);
});
test('empty album has no date sections',()=>assert.deepEqual(groupPhotosByDate([]),[]));
