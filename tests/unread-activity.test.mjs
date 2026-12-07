import test from 'node:test';import assert from 'node:assert/strict';import {PGlite} from '@electric-sql/pglite';import {readFile} from 'node:fs/promises';
test('unread tracks shared partner activity, completed uploads, privacy and account-scoped read markers',async()=>{
 const db=new PGlite(),a='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',b='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',p='cccccccc-cccc-cccc-cccc-cccccccccccc',e='dddddddd-dddd-dddd-dddd-dddddddddddd';try{
 await db.exec(`create role anon;create role authenticated;create schema auth;create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.actor',true),'')::uuid$$;grant usage on schema auth to authenticated;create table members(id uuid primary key);insert into members values ('${a}'),('${b}');create function public.is_home_member() returns boolean language sql stable security definer as $$select exists(select 1 from public.members where id=auth.uid())$$;create table photos(id uuid primary key,owner_id uuid,ready boolean,deleted_at timestamptz);create table entries(id uuid primary key,owner_id uuid,kind text,title text,content text,event_date date,done boolean default false,private boolean default false,deleted_at timestamptz);create table messages(id uuid primary key,owner_id uuid);create publication supabase_realtime;`);
 await db.exec(await readFile(new URL('../supabase/migrations/020_unread_activity.sql',import.meta.url),'utf8'));
 await db.exec(await readFile(new URL('../supabase/migrations/021_unread_anchor.sql',import.meta.url),'utf8'));
 await db.exec(`set test.actor='${a}';insert into photos values ('${p}','${a}',false,null);`);
 assert.equal((await db.query('select count(*)::int as n from home_notifications')).rows[0].n,0);
 await db.exec(`update photos set ready=true;update photos set ready=true;insert into entries(id,owner_id,kind,title,content,private) values ('${e}','${a}','diary','Private','secret',true);`);
 assert.equal((await db.query('select count(*)::int as n from home_notifications')).rows[0].n,1);
 await db.exec(`update entries set private=false;insert into messages values ('${p}','${a}');set role authenticated;`);
 let data=(await db.query('select unread_home_activity() as data')).rows[0].data;assert.deepEqual(data.counts,{});
 await db.exec(`set test.actor='${b}'`);data=(await db.query('select unread_home_activity() as data')).rows[0].data;assert.deepEqual(data.counts,{photos:1,diary:1,chat:1});assert.deepEqual(data.targets,{photos:p,diary:e,chat:p});
 await db.query(`select read_home_activity('photos','2000-01-01')`);assert.equal((await db.query('select unread_home_activity() as data')).rows[0].data.counts.photos,1);
 await db.query(`select read_home_activity('photos',$1)`,[data.as_of]);assert.equal((await db.query('select unread_home_activity() as data')).rows[0].data.counts.photos,undefined);
 assert.equal((await db.query('select unread_home_activity() as data')).rows[0].data.counts.chat,1);
 await db.exec(`reset role;set test.actor='${a}';update entries set private=true;set role authenticated;set test.actor='${b}'`);assert.equal((await db.query('select unread_home_activity() as data')).rows[0].data.counts.diary,undefined);
 await db.exec(`set test.actor=''`);await assert.rejects(db.query(`select read_home_activity('chat',now())`),/Forbidden/);
 }finally{await db.close()}
});


