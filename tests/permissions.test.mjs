import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('PostgreSQL enforces diary, membership, author and shared-wish permissions', async () => {
  const db = new PGlite();
  try {
    // Emulate the two standard Supabase roles and auth.uid(), not application policies.
    await db.exec(`
      create role anon nologin; create role authenticated nologin;
      create schema auth; create table auth.users(id uuid primary key, email text);
      create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema auth to authenticated;
      grant execute on function auth.uid() to authenticated;
      create publication supabase_realtime;
    `);
    await db.exec(await readFile(new URL('../supabase/migrations/001_initial.sql',import.meta.url),'utf8'));
    await db.exec(await readFile(new URL('../supabase/tests/permissions.sql',import.meta.url),'utf8'));
    assert.equal((await db.query('select count(*)::int as n from public.members')).rows[0].n,0);
    await db.exec(`begin;
      insert into auth.users(id,email) values
      ('00000000-0000-4000-8000-000000000001','a@test.invalid'),
      ('00000000-0000-4000-8000-000000000002','b@test.invalid');
      insert into public.members values
      ('00000000-0000-4000-8000-000000000001',1,'A'),
      ('00000000-0000-4000-8000-000000000002',2,'B');
      insert into public.entries(id,owner_id,kind,title) values
      ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','wish','Shared wish');
      set local role authenticated;
      select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
      select public.set_wish_done('10000000-0000-4000-8000-000000000001',true);`);
    assert.equal((await db.query('select done from public.entries')).rows[0].done,true);
    const tamper = await db.query("update public.entries set content='tamper' where owner_id='00000000-0000-4000-8000-000000000002' returning id");
    assert.equal(tamper.rows.length,0,'Partner must not edit another author’s record');
    assert.equal((await db.query('select content from public.entries')).rows[0].content,'');
    await db.exec('rollback');
    await db.exec('begin; set local role anon;');
    await assert.rejects(db.query('select * from public.entries'), /permission denied/);
    await db.exec('rollback');
  } finally { await db.close(); }
});
