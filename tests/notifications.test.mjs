import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('email queue batches chats, ignores private diaries, isolates preferences and locks jobs',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key,email text);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;
    create publication supabase_realtime;`);
  await db.exec(await readFile(new URL('../supabase/migrations/001_initial.sql',import.meta.url),'utf8'));
  await db.exec(await readFile(new URL('../supabase/migrations/006_email_notifications.sql',import.meta.url),'utf8'));
  await db.exec(await readFile(new URL('../supabase/migrations/007_mail_lookup_permissions.sql',import.meta.url),'utf8'));
  await db.exec(`insert into auth.users values
    ('00000000-0000-4000-8000-000000000001','a@test.invalid'),('00000000-0000-4000-8000-000000000002','b@test.invalid');
    insert into public.members values ('00000000-0000-4000-8000-000000000001',1,'A'),('00000000-0000-4000-8000-000000000002',2,'B');
    insert into public.notification_preferences(user_id,messages,diaries) values ('00000000-0000-4000-8000-000000000002',true,true);
    insert into public.messages(owner_id,content) values ('00000000-0000-4000-8000-000000000001','one'),('00000000-0000-4000-8000-000000000001','two');
    insert into public.entries(id,owner_id,kind,title,private) values ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','diary','private',true);`);
  assert.equal((await db.query('select count(*)::int n from public.notification_outbox')).rows[0].n,1);
  assert.equal((await db.query('select recipient_id from public.notification_outbox')).rows[0].recipient_id,'00000000-0000-4000-8000-000000000002');
  await db.exec("update public.entries set private=false where kind='diary'");
  assert.equal((await db.query('select count(*)::int n from public.notification_outbox')).rows[0].n,2);
  await db.exec("update public.entries set title='revised' where kind='diary'");
  assert.equal((await db.query('select count(*)::int n from public.notification_outbox')).rows[0].n,2);
  await db.exec('set role service_role');
  assert.equal((await db.query('select id from public.members')).rows.length,2);
  assert.equal((await db.query('select id,private,deleted_at,done,event_date,kind from public.entries')).rows.length,1);
  await assert.rejects(db.query('select content from public.entries'),/permission denied/);
  await db.exec('reset role');
  await db.exec("set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false)");
  assert.equal((await db.query('select * from public.notification_preferences')).rows.length,0);
  assert.equal((await db.query('update public.notification_preferences set messages=false returning user_id')).rows.length,0);
  await assert.rejects(db.query('select * from public.notification_outbox'),/permission denied/);
  await assert.rejects(db.query('select * from public.claim_home_emails()'),/permission denied/);
  await db.exec("reset role; update public.notification_outbox set due_at=now()-interval '1 minute'");
  assert.equal((await db.query('select * from public.claim_home_emails()')).rows.length,2);
  assert.equal((await db.query('select * from public.claim_home_emails()')).rows.length,0);
  await db.exec("update public.notification_outbox set state='pending',created_at=now()-interval '3 days'");
  await db.query('select * from public.claim_home_emails()');
  assert.equal((await db.query("select count(*)::int n from public.notification_outbox where state='cancelled'")).rows[0].n,2);
 }finally{await db.close()}
});
