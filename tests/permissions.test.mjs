import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('PostgreSQL enforces diary, membership, author and shared-wish permissions', async () => {
  const db = new PGlite();
  try {
    // Emulate the two standard Supabase roles and auth.uid(), not application policies.
    await db.exec(`
      create role anon nologin; create role authenticated nologin; create role service_role bypassrls;
      create schema auth; create table auth.users(id uuid primary key, email text);
      create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema auth to authenticated;
      grant execute on function auth.uid() to authenticated;
      create publication supabase_realtime;
    `);
    await db.exec(await readFile(new URL('../supabase/migrations/001_initial.sql',import.meta.url),'utf8'));
    const metadataMigration = await readFile(new URL('../supabase/migrations/002_photo_metadata.sql',import.meta.url),'utf8');
    await db.exec(metadataMigration);
    await db.exec(metadataMigration); // safe if an operator runs the additive upgrade again
    const coverMigration = await readFile(new URL('../supabase/migrations/003_story_cover.sql',import.meta.url),'utf8');
    await db.exec(coverMigration);
    await db.exec(coverMigration);
    await db.exec(await readFile(new URL('../supabase/tests/permissions.sql',import.meta.url),'utf8'));
    await db.exec(await readFile(new URL('../supabase/migrations/004_plan_completion.sql',import.meta.url),'utf8'));
    const sharedPlans = await readFile(new URL('../supabase/migrations/005_shared_plan_editing.sql',import.meta.url),'utf8');
    await db.exec(sharedPlans); await db.exec(sharedPlans);
    await db.exec(await readFile(new URL('../supabase/migrations/008_login_gallery.sql',import.meta.url),'utf8'));
    const provinceMigration=await readFile(new URL('../supabase/migrations/009_photo_province.sql',import.meta.url),'utf8');
    await db.exec(provinceMigration); await db.exec(provinceMigration);
    const sharedPhotos=await readFile(new URL('../supabase/migrations/010_shared_photo_information.sql',import.meta.url),'utf8');
    await db.exec(sharedPhotos); await db.exec(sharedPhotos);
    assert.equal((await db.query('select count(*)::int as n from public.members')).rows[0].n,0);
    await db.exec(`begin;
      insert into auth.users(id,email) values
      ('00000000-0000-4000-8000-000000000001','a@test.invalid'),
      ('00000000-0000-4000-8000-000000000002','b@test.invalid');
      insert into public.members values
      ('00000000-0000-4000-8000-000000000001',1,'A'),
      ('00000000-0000-4000-8000-000000000002',2,'B');
      insert into public.entries(id,owner_id,kind,title,private,event_date) values
      ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','wish','Shared wish',false,null),
      ('10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002','diary','Private diary',true,null),
      ('10000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000002','anniversary','Our anniversary',false,'2026-12-16');
      insert into public.photos(id,owner_id,caption,content_type,size,preview_size,ready,created_at) values
      ('20000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','Old photo','image/jpeg',100,50,true,'2026-12-01T00:00:00Z'),
      ('20000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002','Partner photo','image/jpeg',100,50,true,'2026-12-01T00:00:00Z');
      set local role authenticated;
      select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
      select public.set_wish_done('10000000-0000-4000-8000-000000000001',true);`);
    assert.equal((await db.query("select done from public.entries where kind='wish'")).rows[0].done,true);
    assert.equal((await db.query('select login_visible from public.photos limit 1')).rows[0].login_visible,false,'New photos stay excluded from public login gallery');
    assert.equal((await db.query('select province_code from public.photos limit 1')).rows[0].province_code,'320000','New photos default to Jiangsu');
    await db.exec("update public.photos set login_visible=true where id='20000000-0000-4000-8000-000000000001'");
    await db.exec("update public.photos set province_code='310000' where id='20000000-0000-4000-8000-000000000001'");
    assert.equal((await db.query("select province_code from public.photos where id='20000000-0000-4000-8000-000000000001'")).rows[0].province_code,'310000');
    assert.equal((await db.query("update public.photos set province_code='110000' where id='20000000-0000-4000-8000-000000000002' returning id")).rows.length,0);
    await db.exec('savepoint province_guard');
    await assert.rejects(db.exec("update public.photos set province_code='000000' where id='20000000-0000-4000-8000-000000000001'"),/photos_province_code_check/);
    await db.exec('rollback to savepoint province_guard');
    const sharedEdit = await db.query("update public.entries set title='Our new plan',content='Together',event_date='2026-12-31' where kind='wish' returning id");
    assert.equal(sharedEdit.rows.length,1,'Partner can edit a shared plan');
    assert.equal((await db.query("update public.entries set content='tamper' where kind='diary' returning id")).rows.length,0,'Private diary stays protected');
    await db.exec("select public.set_plan_done('10000000-0000-4000-8000-000000000003',true)");
    assert.equal((await db.query("select done from public.entries where kind='anniversary'")).rows[0].done,true);
    await db.exec('savepoint diary_guard');
    await assert.rejects(db.exec("select public.set_plan_done('10000000-0000-4000-8000-000000000002',true)"),/Plan not found/);
    await db.exec('rollback to savepoint diary_guard');
    await db.exec("update public.photos set caption='First trip',taken_on='2024-02-29',story='A memory from before upload' where id='20000000-0000-4000-8000-000000000001'");
    const photo = (await db.query("select caption,taken_on::text,story,created_at::text from public.photos where id='20000000-0000-4000-8000-000000000001'")).rows[0];
    assert.equal(photo.taken_on,'2024-02-29');
    assert.equal(photo.story,'A memory from before upload');
    await db.exec("update public.home_settings set cover_photo_id='20000000-0000-4000-8000-000000000001',cover_line='我们的日常' where id=1");
    assert.match(photo.created_at,/2026-12-01/);
    assert.equal((await db.query("update public.photos set story='tamper' where id='20000000-0000-4000-8000-000000000002' returning id")).rows.length,0);
    await db.exec("select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true)");
    assert.equal((await db.query("update public.photos set login_visible=false where id='20000000-0000-4000-8000-000000000001' returning id")).rows.length,0,'Partner cannot change the uploader’s photo publicity choice');
    assert.equal((await db.query("select story from public.photos where id='20000000-0000-4000-8000-000000000001'")).rows[0].story,'A memory from before upload');
    const cover = (await db.query('select cover_photo_id,cover_line from public.home_settings where id=1')).rows[0];
    assert.equal(cover.cover_photo_id,'20000000-0000-4000-8000-000000000001');
    assert.equal(cover.cover_line,'我们的日常');
    assert.equal((await db.query("select content from public.entries where kind='diary'")).rows[0].content,'');
    const plan = (await db.query("select title,content,event_date::text from public.entries where kind='wish'")).rows[0];
    assert.equal(plan.title,'Our new plan'); assert.equal(plan.content,'Together'); assert.equal(plan.event_date,'2026-12-31');
    await db.exec("select public.edit_photo_information('20000000-0000-4000-8000-000000000001','Together','2024-03-01','Edited by partner','330000',null)");
    const updated=(await db.query("select caption,taken_on::text,story,province_code,login_visible,owner_id::text from public.photos where id='20000000-0000-4000-8000-000000000001'")).rows[0];
    assert.equal(updated.caption,'Together');assert.equal(updated.taken_on,'2024-03-01');assert.equal(updated.story,'Edited by partner');assert.equal(updated.province_code,'330000');
    assert.equal(updated.login_visible,true);assert.equal(updated.owner_id,'00000000-0000-4000-8000-000000000001');
    for(const [sql,reason] of [
      ["select public.edit_photo_information('20000000-0000-4000-8000-000000000001','x',null,'','320000',false)",/Only uploader/],
      ["select public.edit_photo_information('20000000-0000-4000-8000-000000000001','x',null,'','000000',null)",/photos_province_code_check/],
      ["select public.edit_photo_information('20000000-0000-4000-8000-000000000099','x',null,'','320000',null)",/Photo not found/]
    ]){await db.exec('savepoint shared_photo_guard');await assert.rejects(db.exec(sql),reason);await db.exec('rollback to savepoint shared_photo_guard');}
    await db.exec("select public.edit_photo_information('20000000-0000-4000-8000-000000000001','Together',null,'',null,null)");
    assert.equal((await db.query("select province_code from public.photos where id='20000000-0000-4000-8000-000000000001'")).rows[0].province_code,null,'Members can explicitly leave province unset');
    await db.exec('reset role');
    await db.exec(await readFile(new URL('../supabase/migrations/022_shared_login_visibility.sql',import.meta.url),'utf8'));
    await db.exec("begin;set local role authenticated;select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true)");
    await db.exec("select public.edit_photo_information('20000000-0000-4000-8000-000000000001','Together',null,'',null,false)");
    assert.equal((await db.query("select login_visible from public.photos where id='20000000-0000-4000-8000-000000000001'")).rows[0].login_visible,false,'Partner can disable login previews');
    await db.exec("select public.edit_photo_information('20000000-0000-4000-8000-000000000001','Together',null,'',null,true)");
    assert.equal((await db.query("select login_visible from public.photos where id='20000000-0000-4000-8000-000000000001'")).rows[0].login_visible,true,'Partner can enable login previews');
    await db.exec("select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000099',true); savepoint nonmember_guard;");
    await assert.rejects(db.exec("select public.edit_photo_information('20000000-0000-4000-8000-000000000001','x',null,'','320000',null)"),/Home membership required/);
    await db.exec('rollback to savepoint nonmember_guard');
    await db.exec("reset role; update public.photos set province_code='110000' where id='20000000-0000-4000-8000-000000000002'");
    await db.exec(await readFile(new URL('../supabase/migrations/011_fill_existing_photo_province.sql',import.meta.url),'utf8'));
    const locations=(await db.query('select province_code from public.photos order by id')).rows;
    assert.deepEqual(locations.map(row=>row.province_code),['320000','110000'],'Existing unspecified photos get Jiangsu while recorded locations stay unchanged');
    const loginDefaults=await readFile(new URL('../supabase/migrations/014_login_gallery_default.sql',import.meta.url),'utf8');
    await db.exec(loginDefaults);
    assert.equal((await db.query('select count(*)::int as n from public.photos where deleted_at is null and not login_visible')).rows[0].n,0,'All active existing photos are allowed after the requested backfill');
    assert.equal((await db.query("select column_default from information_schema.columns where table_schema='public' and table_name='photos' and column_name='login_visible'")).rows[0].column_default,'true','Future uploads default to allowed');
    assert.equal((await db.query('select cover_photo_id from public.home_settings where id=1')).rows[0].cover_photo_id,null,'Legacy cover choice is cleared');
    await db.exec('rollback');
    await db.exec('begin; set local role anon;');
    await assert.rejects(db.query('select * from public.entries'), /permission denied/);
    await db.exec('rollback');
  } finally { await db.close(); }
});
