import test from 'node:test'
import assert from 'node:assert/strict'
import {PGlite} from '@electric-sql/pglite'
import {readFile,readdir} from 'node:fs/promises'

const alice='11111111-1111-4111-8111-111111111111',bob='22222222-2222-4222-8222-222222222222'
const guest='33333333-3333-4333-8333-333333333333',photo=crypto.randomUUID(),letter=crypto.randomUUID()
const text=crypto.randomUUID(),spoken=crypto.randomUUID(),voice=crypto.randomUUID(),base=crypto.randomUUID()
const dir=new URL('../supabase/migrations/',import.meta.url)

test('two-person keepsakes with database roles and actual migrations',async t=>{
 const db=new PGlite()
 const run=sql=>db.exec(sql)
 const row=async sql=>(await db.query(sql)).rows[0]
 const count=async query=>(await row('select count(*)::int as n from '+query)).n
 const actor=id=>run(`reset role;set request.jwt.claim.sub='${id}';set role authenticated;`)
 const unread=async()=> (await row('select unread_home_activity() as u')).u
 try{
  await run(`create role anon;create role authenticated;create role service_role bypassrls;
   create schema auth;create table auth.users(id uuid primary key,email text);
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   grant usage on schema auth to authenticated;create publication supabase_realtime;`)
  for(const file of (await readdir(dir)).sort()){
   if(!/^(001|002|003|004|005|008|009|010|012|013|014|016|017|018|019|020|021|022|023|024|025)_/.test(file))continue
   const sql=await readFile(new URL(file,dir),'utf8')
   await run(sql)
   if(/^02[345]/.test(file))await run(sql)
  }
  await run(`insert into auth.users(id) values('${alice}'),('${bob}'),('${guest}');
    insert into members values ('${alice}',1,'A'),('${bob}',2,'B');
    insert into photos(id,owner_id,content_type,size,preview_size,ready,taken_on,province_code)
    values ('${photo}','${alice}','image/jpeg',30,12,true,'2020-02-29','320000');
    insert into voice_notes(id,owner_id,photo_id,content_type,size,duration,ready)
    values ('${base}','${alice}','${photo}','audio/mp4',50,3,true);`)
  await t.test('text, reactions, retries, personal deletion and an isolated pending recording',async()=>{
   await actor(bob)
   await run(`select read_home_activity('photos',now());
    select leave_photo_reply('${text}','${photo}','一起去看海',false,'hug');
    select leave_photo_reply('${text}','${photo}','一起去看海',false,'hug');
    select leave_photo_reply('${spoken}','${photo}','',true);
    insert into voice_notes(id,owner_id,reply_id,content_type,size,duration)
    values ('${voice}','${bob}','${spoken}','audio/mp4',70,4);`)
   await assert.rejects(run(`select complete_voice_note('${voice}','${bob}')`),/permission denied/)
   await actor(alice)
   assert.equal(await count('photo_replies'),1)
   assert.equal(await count('voice_notes'),1)
   assert.equal(await count('home_notifications'),1)
   assert.deepEqual((await unread()).photo_updates,[{id:photo,replies:[text]}])
   await assert.rejects(run(`select remove_photo_reply('${text}')`))
   await assert.rejects(run(`insert into voice_notes(id,owner_id,reply_id,content_type,size,duration)
    values (gen_random_uuid(),'${alice}','${spoken}','audio/mp4',70,4)`))
   await run(`reset role;set role service_role;select complete_voice_note('${voice}','${bob}');select complete_voice_note('${voice}','${bob}');`)
   await actor(alice)
   assert.equal(await count('photo_replies'),2)
   assert.equal(await count('voice_notes'),2)
   assert.equal(await count('home_notifications'),2)
   assert.equal((await unread()).counts.photos,1)
   await actor(bob);await run(`select remove_photo_reply('${spoken}')`)
   await actor(alice);assert.equal(await count('voice_notes'),1)
   assert.equal(await count('home_notifications'),1)
   await run(`select set_photo_archived('${photo}',true)`)
   assert.equal(await count('photo_replies'),0)
   assert.equal((await unread()).counts.photos,undefined)
   await assert.rejects(run(`select leave_photo_reply(gen_random_uuid(),'${photo}','test',false)`))
   await run(`select set_photo_archived('${photo}',false)`)
  })
  const tomorrow="(now() at time zone 'Asia/Shanghai')::date+1"
  await t.test('envelopes only before Shanghai midnight, including for sender and export',async()=>{
   await actor(alice)
   await assert.rejects(run(`select seal_time_letter(gen_random_uuid(),${tomorrow}-1,'hi','hi')`))
   await run(`select seal_time_letter('${letter}',${tomorrow},'surprise','secret');
     select seal_time_letter('${letter}',${tomorrow},'surprise','secret')`)
   assert.equal(await count('time_letters'),0)
   const envelope=await row('select * from time_mailbox()')
   assert.equal(envelope.can_open,false);assert.ok(!('body' in envelope)&&!('title' in envelope))
   await actor(bob)
   assert.equal(await count('time_letters'),0)
   assert.equal((await unread()).counts.diary,undefined)
   await run("select read_home_activity('diary','infinity')")
   assert.equal(await count(`home_notifications where letter_id='${letter}' and read_at is null`),1)
   await assert.rejects(run(`select recall_time_letter('${letter}')`))
   await run(`reset role;update time_letters set open_on='2020-02-29';
    update home_notifications set created_at=now() where letter_id='${letter}'`)
   await actor(bob)
   assert.equal((await row('select * from time_mailbox()')).can_open,true)
   assert.equal((await row('select body from time_letters')).body,'secret')
   assert.equal((await unread()).mail_target,letter)
   const update=crypto.randomUUID()
   await actor(alice)
   await run(`insert into entries(id,owner_id,kind,title,content,event_date,private) values
    ('${update}','${alice}','diary','this morning','shared','2022-08-02',false)`)
   await actor(bob)
   assert.deepEqual((await unread()).journal_updates,[{id:letter,mail:true},{id:update,mail:false}])
   await run("select read_home_activity('diary',now())")
   assert.deepEqual((await unread()).journal_updates,[])
   const pending=crypto.randomUUID()
   await actor(alice)
   await run(`select seal_time_letter('${pending}',${tomorrow},'title','text');select recall_time_letter('${pending}')`)
   assert.equal(await count('time_mailbox()'),1)
   await assert.rejects(run(`select recall_time_letter('${letter}')`))
  })
  await t.test('calendar and report include all dated media, omit private and archived content and separate videos',async()=>{
   await run(`reset role;update home_settings set start_date='2019-09-01';
     insert into entries(owner_id,kind,title,content,event_date,private,done) values
     ('${alice}','diary','private','hidden','2020-02-29',true,false),
     ('${bob}','diary','letter','<!--our-universe:letter:v1-->'||chr(10)||'hi','2020-02-29',false,false),
     ('${alice}','diary','journal','shared','2020-02-29',false,false),
     ('${alice}','wish','plan','ok','2020-02-29',false,true);
     insert into photos(id,owner_id,content_type,size,preview_size,ready,taken_on,duration,province_code) values
     (gen_random_uuid(),'${alice}','video/mp4',100,10,true,'2020-02-29',5,'110000'),
     (gen_random_uuid(),'${alice}','image/jpeg',100,10,false,'2020-02-29',null,'120000'),
     (gen_random_uuid(),'${alice}','image/jpeg',100,10,true,null,null,'130000'),
     (gen_random_uuid(),'${alice}','image/jpeg',100,10,true,((now() at time zone 'Asia/Shanghai')::date-interval '1 year')::date,null,'130000');`)
   await actor(alice)
   const report=(await row('select year_in_memories(2020) as report')).report
   assert.deepEqual([report.photos,report.videos,report.letters,report.diaries,report.plans,report.provinces,report.together],[1,1,2,1,1,2,366])
   assert.equal(report.peak_day,'2020-02-29')
   assert.equal(report.months[1],2);assert.equal(report.months.length,12)
   assert.deepEqual(report.covers,[photo])
   assert.equal(await count("shared_day_entries('2020-02-29')"),4)
   assert.equal(await count("memory_dates('2020-02-01')"),1)
   assert.equal(await count("memory_dates()"),1)
   await actor(bob)
   await run(`select hide_login_previews(array['${photo}']::uuid[])`)
   const updated=await row(`select * from photos where id='${photo}'`)
   assert.equal(updated.login_visible,false);assert.equal(updated.owner_id,alice)
   await assert.rejects(count('login_media_sample()'),/permission denied/)
   await run(`select set_plan_done(id,false) from entries where kind='wish';select set_plan_done(id,true) from entries where kind='wish'`)
   assert.ok((await row("select completed_at from entries where kind='wish'")).completed_at)
  })
  await t.test('only the recipient sees the latest hug and dismissals do not drop newer hugs',async()=>{
   const hug=async()=> (await row("select home_surprises()->>'hug' as id")).id
   await actor(alice)
   await run('select send_home_hug()')
   assert.equal(await hug(),null)
   await actor(bob)
   const previous=await hug()
   assert.ok(previous)
   await actor(alice)
   await run('select send_home_hug()')
   await actor(bob)
   const current=await hug()
   assert.notEqual(previous,current)
   await run(`select receive_home_hug('${previous}')`)
   assert.equal(await hug(),current)
   await actor(alice)
   await run(`select receive_home_hug('${current}')`)
   await actor(bob)
   assert.equal(await hug(),current)
   await run(`select receive_home_hug('${current}')`)
   assert.equal(await hug(),null)
  })
  await t.test('only the uploader can write a photo digest, and hidden pending photos retain privacy',async()=>{
   const id=crypto.randomUUID()
   await actor(alice)
   await run(`insert into photos(id,owner_id,content_type,size,preview_size)
    values('${id}','${alice}','image/jpeg',100,20);
    update photos set login_visible=false,taken_on='2022-11-01',province_code='320000',story='hello',file_sha256=repeat('1',64) where id='${id}';
    update photos set ready=true where id='${id}'`)
   await assert.rejects(run(`update photos set file_sha256='invalid' where id='${id}'`))
   await actor(bob)
   await run(`update photos set file_sha256=repeat('2',64) where id='${id}'`)
   const result=await row(`select file_sha256,login_visible,story from photos where id='${id}'`)
   assert.equal(result.file_sha256,'1'.repeat(64));assert.equal(result.login_visible,false);assert.equal(result.story,'hello')
  })
  await t.test('outsiders and logged-out users cannot use private features',async()=>{
   await actor(guest)
   for(const table of ['photo_replies','time_letters','time_mailbox()','memory_dates()'])assert.equal(await count(table),0)
   await assert.rejects(run('select send_home_hug()'))
   assert.equal((await row('select home_surprises() as card')).card,null)
   await assert.rejects(run('select year_in_memories(2020)'))
   await assert.rejects(run(`select leave_photo_reply(gen_random_uuid(),'${photo}','no',false)`))
   await assert.rejects(run(`select seal_time_letter(gen_random_uuid(),${tomorrow},'hi','hi')`))
   await assert.rejects(run(`select hide_login_previews(array['${photo}']::uuid[])`))
   await run('reset role;set role anon')
   await assert.rejects(run('select send_home_hug()'),/permission denied/)
   for(const table of ['photo_replies','time_letters','time_mailbox()','memory_dates()'])await assert.rejects(count(table),/permission denied/)
  })
 }finally{await db.close()}
})
