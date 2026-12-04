import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {PGlite} from '@electric-sql/pglite';
import {decodePage,pageCursor,mergeMedia} from '../src/media-paging.ts';
test('cursor paging covers over five hundred photos across tied dates and undated records without gaps or duplicates',async()=>{
 const db=new PGlite();try{
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated;create publication supabase_realtime;`);
  await db.exec(await readFile(new URL('../supabase/migrations/001_initial.sql',import.meta.url),'utf8'));
  await db.exec(`alter table public.photos add column taken_on date,add column province_code text,add column login_visible boolean default true;grant select on public.photos to service_role;`);
  for(const file of ['017_media_paging.sql','018_media_samples.sql']){const sql=await readFile(new URL('../supabase/migrations/'+file,import.meta.url),'utf8');await db.exec(sql);await db.exec(sql)}
  const owner='00000000-0000-4000-8000-000000000001';
  await db.exec(`insert into auth.users values('${owner}');insert into public.members(id,display_name,slot)values('${owner}','test',1);insert into public.photos(id,owner_id,content_type,size,preview_size,ready,taken_on,province_code,created_at,login_visible) select md5(i::text)::uuid,'${owner}','image/jpeg',100,50,true,case when i%5=0 then null else date '2026-01-01'+(i%7) end,case when i%2=0 then '320000' else '420000' end,timestamp with time zone '2026-01-01 00:00:00Z'+(i%10)*interval '1 second',i%3<>0 from generate_series(1,501)i;select set_config('request.jwt.claim.sub','${owner}',false);set role authenticated;`);
  let rows=[],cursor=pageCursor([]),rounds=0;
  for(;;){const result=await db.query('select * from public.album_page($1,$2,$3,$4)',Object.values(cursor));const page=decodePage(result.rows);rows=mergeMedia(rows,page.items);rounds++;if(!page.hasMore)break;cursor=pageCursor(page.items);assert.ok(rounds<40)}
  assert.equal(rows.length,501);assert.ok(rounds>20);assert.equal(new Set(rows.map(p=>p.id)).size,501);
  const undated=rows.findIndex(p=>!p.taken_on);assert.ok(undated>0);assert.ok(rows.slice(undated).every(p=>!p.taken_on));
  // Insert before the cursor: subsequent paging is not shifted as offset paging would be.
  const first=decodePage((await db.query('select * from public.album_page()')).rows),before=pageCursor(first.items);
  await db.exec(`reset role;insert into public.photos(owner_id,content_type,size,preview_size,ready,taken_on)values('${owner}','image/jpeg',100,50,true,'2099-01-01');set role authenticated;`);
  const after=decodePage((await db.query('select * from public.album_page($1,$2,$3,$4)',Object.values(before))).rows);
  assert.deepEqual(after.items.map(p=>p.id),rows.slice(24,48).map(p=>p.id));
  const sample=(await db.query('select * from public.home_media_sample(72)')).rows;assert.equal(sample.length,72);assert.equal(new Set(sample.map(p=>p.id)).size,72);
  const counts=(await db.query('select * from public.province_media_counts()')).rows;assert.equal(counts.reduce((sum,p)=>sum+Number(p.total),0),502);
  const province=(await db.query("select * from public.province_media_page('320000')")).rows;assert.equal(province.length,25);assert.ok(province.every(p=>p.province_code==='320000'));
  await assert.rejects(()=>db.query('select * from public.login_media_sample()'));
  await db.exec('reset role;set role service_role');const publicRows=(await db.query('select * from public.login_media_sample()')).rows;assert.equal(publicRows.length,120);assert.equal(new Set(publicRows.map(p=>p.id)).size,120);
  await db.exec(`reset role;select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);set role authenticated`);
  assert.equal((await db.query('select * from public.album_page()')).rows.length,0);assert.equal((await db.query('select * from public.home_media_sample()')).rows.length,0);assert.equal((await db.query('select * from public.province_media_counts()')).rows.length,0);
 }finally{await db.close()}
});
