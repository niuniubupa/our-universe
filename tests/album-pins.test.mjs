import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {PGlite} from '@electric-sql/pglite';
test('shared pins persist, remain idempotent, and reject outsiders and archived photos',async()=>{
 const db=new PGlite();try{
 await db.exec(`create role anon;create role authenticated;create table photos(id uuid primary key,ready boolean,deleted_at timestamptz);create function public.is_home_member() returns boolean language sql as $$select current_setting('test.member',true)='yes'$$;insert into photos values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',true,null),('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',true,now());`);
 const sql=await readFile(new URL('../supabase/migrations/019_album_pins.sql',import.meta.url),'utf8');await db.exec(sql);await db.exec(sql);
 await assert.rejects(db.query(`select set_photo_pinned('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',true)`),/membership/i);
 await db.exec(`set test.member='yes';set role authenticated`);
 await db.query(`select set_photo_pinned('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',true)`);
 await db.exec('reset role');const before=(await db.query('select pinned_at from photos where deleted_at is null')).rows[0].pinned_at;
 assert.ok(before);await db.query(`select set_photo_pinned('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',true)`);assert.deepEqual((await db.query('select pinned_at from photos where deleted_at is null')).rows[0].pinned_at,before);
 await assert.rejects(db.query(`select set_photo_pinned('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',true)`),/not found/i);
 await db.query(`select set_photo_pinned('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',false)`);assert.equal((await db.query('select pinned_at from photos where deleted_at is null')).rows[0].pinned_at,null);
 assert.equal((await db.query(`select has_function_privilege('anon','public.set_photo_pinned(uuid,boolean)','execute') as allowed`)).rows[0].allowed,false);
 }finally{await db.close()}
});
