import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {PGlite} from '@electric-sql/pglite';
import {uploadType,validMediaUpload} from '../supabase/functions/_shared/media-files.ts';
test('video upload validation restricts formats, bytes, duration and cover without changing image limits',()=>{
 assert.equal(uploadType({name:'Phone.MOV',type:''}),'video/quicktime');assert.equal(uploadType({name:'fake.mp4',type:'text/html'}),'text/html');
 for(const type of ['video/mp4','video/webm','video/quicktime']){
  assert.equal(validMediaUpload(type,104857600,1000,600),true);
  for(const duration of [undefined,0,-1,601,NaN,Infinity])assert.equal(validMediaUpload(type,1000,1000,duration),false);
  assert.equal(validMediaUpload(type,104857601,1000,30),false);
 }
 assert.equal(validMediaUpload('image/jpeg',20971520,1000),true);assert.equal(validMediaUpload('image/jpeg',20971521,1000),false);
 assert.equal(validMediaUpload('video/mp4',1000,4194305,30),false);assert.equal(validMediaUpload('text/html',1000,1000,30),false);
});
test('database upgrade preserves photos, supports retrying the upgrade, and enforces video constraints and private member access',async()=>{
 const db=new PGlite();try{
  await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated;create publication supabase_realtime;`);
  await db.exec(await readFile(new URL('../supabase/migrations/001_initial.sql',import.meta.url),'utf8'));
  const migration=await readFile(new URL('../supabase/migrations/016_album_video.sql',import.meta.url),'utf8');await db.exec(migration);await db.exec(migration);
  const id='00000000-0000-4000-8000-000000000001';
  await db.exec(`insert into auth.users values ('${id}');insert into public.members(id,display_name,slot)values('${id}','test',1);select set_config('request.jwt.claim.sub','${id}',false);set role authenticated;`);
  await db.exec(`insert into public.photos(owner_id,caption,content_type,size,preview_size)values('${id}','image','image/jpeg',1000,100);insert into public.photos(owner_id,caption,content_type,size,preview_size,duration)values('${id}','video','video/mp4',104857600,100,600);`);
  assert.equal((await db.query('select count(*)::int as n from public.photos')).rows[0].n,2);
  await assert.rejects(()=>db.exec(`insert into public.photos(owner_id,content_type,size,preview_size)values('${id}','video/mp4',1000,100)`));
  await assert.rejects(()=>db.exec(`insert into public.photos(owner_id,content_type,size,preview_size,duration)values('${id}','video/mp4',104857601,100,1)`));
  await db.exec(`select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false)`);assert.equal((await db.query('select count(*)::int as n from public.photos')).rows[0].n,0);
 }finally{await db.close()}
});
