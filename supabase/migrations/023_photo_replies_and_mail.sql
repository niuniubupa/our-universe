begin;
-- Original photo narration and member replies have independent lifetimes.
create table if not exists public.photo_replies (
 id uuid primary key,
 photo_id uuid not null references public.photos(id),
 owner_id uuid not null default auth.uid() references public.members(id),
 body text not null check (length(body)<=2000),
 reaction text check (reaction in ('love','hug','kiss')),
 has_voice boolean not null,
 published boolean not null default false,
 created_at timestamptz not null default now(),
 deleted_at timestamptz,
 check (length(btrim(body))>0 or reaction is not null or has_voice)
);
create index if not exists photo_replies_by_photo on public.photo_replies(photo_id,created_at,id) where deleted_at is null;
alter table public.photo_replies enable row level security;
revoke all on public.photo_replies from public,anon,authenticated;
grant select on public.photo_replies to authenticated;
drop policy if exists replies_read on public.photo_replies;
create policy replies_read on public.photo_replies for select to authenticated using (
 public.is_home_member() and deleted_at is null and (published or owner_id=auth.uid())
 and exists(select 1 from public.photos p where p.id=photo_id and p.ready and p.deleted_at is null)
);

alter table public.voice_notes add column if not exists reply_id uuid references public.photo_replies(id);
alter table public.voice_notes drop constraint if exists voice_notes_check;
alter table public.voice_notes drop constraint if exists voice_target_check;
alter table public.voice_notes add constraint voice_target_check check(num_nonnulls(photo_id,entry_id,reply_id)=1);
create unique index if not exists one_reply_voice on public.voice_notes(reply_id) where ready and deleted_at is null;
grant insert(reply_id) on public.voice_notes to authenticated;

create or replace function public.can_record_photo_reply(p_reply uuid)
returns boolean language sql stable security invoker set search_path='' as $$
 select exists(select 1 from public.photo_replies r where r.id=p_reply and r.owner_id=auth.uid()
   and r.has_voice and not r.published and r.deleted_at is null);
$$;
drop policy if exists reply_voice_read on public.voice_notes;
create policy reply_voice_read on public.voice_notes for select to authenticated using(
 reply_id is not null and deleted_at is null and (ready or owner_id=auth.uid())
 and exists(select 1 from public.photo_replies r where r.id=reply_id and (r.published or r.owner_id=auth.uid()))
);
drop policy if exists reply_voice_insert on public.voice_notes;
create policy reply_voice_insert on public.voice_notes for insert to authenticated with check(
 owner_id=auth.uid() and reply_id is not null and public.can_record_photo_reply(reply_id)
);

create or replace function public.leave_photo_reply(p_id uuid,p_photo uuid,p_body text,p_voice boolean,p_reaction text default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare saved uuid;
begin
 if public.is_home_member() is distinct from true then raise exception 'Forbidden'; end if;
 perform 1 from public.photos where id=p_photo and ready and deleted_at is null for share;
 if not found then raise exception 'Photo unavailable'; end if;
 insert into public.photo_replies as r(id,photo_id,owner_id,body,reaction,has_voice,published)
 values(p_id,p_photo,auth.uid(),btrim(p_body),p_reaction,p_voice,not p_voice)
 on conflict(id) do update set body=excluded.body,reaction=excluded.reaction
 where r.owner_id=auth.uid() and r.photo_id=p_photo and r.deleted_at is null
   and r.has_voice=p_voice and (not r.published or (r.body=excluded.body and r.reaction is not distinct from excluded.reaction))
 returning id into saved;
 if saved is null then raise exception 'Reply unavailable'; end if;
 return saved;
end;$$;

-- Only the existing OSS verification function can make a voice reply visible.
create or replace function public.complete_voice_note(voice_id uuid,actor uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare note public.voice_notes;
begin
 if not exists(select 1 from public.members where id=actor) then raise exception 'Forbidden';end if;
 select * into note from public.voice_notes where id=voice_id and owner_id=actor and deleted_at is null;
 if not found then raise exception 'Voice not found';end if;
 if note.reply_id is not null then
  perform 1 from public.photo_replies r join public.photos p on p.id=r.photo_id
   where r.id=note.reply_id and r.owner_id=actor and r.deleted_at is null and r.has_voice
   and p.ready and p.deleted_at is null for update of r for share of p;
 elsif note.photo_id is not null then
  perform 1 from public.photos where id=note.photo_id and ready and deleted_at is null for update;
 else
  perform 1 from public.entries where id=note.entry_id and owner_id=actor and kind='diary' and deleted_at is null for update;
 end if;
 if not found then raise exception 'Target not editable';end if;
 select * into note from public.voice_notes where id=voice_id and owner_id=actor and deleted_at is null for update;
 if not found then raise exception 'Voice not found';end if;
 if note.ready then return note.id;end if;
 if note.reply_id is not null then
  update public.photo_replies set published=true,created_at=now() where id=note.reply_id and not published;
  if not found then raise exception 'Reply already published';end if;
 else
  update public.voice_notes set deleted_at=now() where id<>note.id and ready and deleted_at is null
   and (photo_id=note.photo_id or entry_id=note.entry_id);
 end if;
 update public.voice_notes set ready=true where id=note.id;
 return note.id;
end;$$;
revoke all on function public.complete_voice_note(uuid,uuid) from public,anon,authenticated;
grant execute on function public.complete_voice_note(uuid,uuid) to service_role;

-- The mailbox RPC exposes envelope metadata only. Even the sender cannot
-- select the subject or body before midnight in Shanghai.
create table if not exists public.time_letters(
 id uuid primary key,
 owner_id uuid not null references public.members(id),
 open_on date not null,
 title text not null check (length(btrim(title)) between 1 and 100),
 body text not null check (length(btrim(body)) between 1 and 20000),
 created_at timestamptz not null default now()
);
alter table public.time_letters enable row level security;
revoke all on public.time_letters from public,anon,authenticated;
grant select on public.time_letters to authenticated;
drop policy if exists delivered_letters on public.time_letters;
create policy delivered_letters on public.time_letters for select to authenticated
 using(public.is_home_member() and open_on <= (now() at time zone 'Asia/Shanghai')::date);
create or replace function public.time_mailbox()
returns table(id uuid,owner_id uuid,open_on date,created_at timestamptz,can_open boolean)
language sql stable security definer set search_path='' as $$
 select l.id,l.owner_id,l.open_on,l.created_at,l.open_on<=(now() at time zone 'Asia/Shanghai')::date
 from public.time_letters l where public.is_home_member()
 order by 5 desc, case when l.open_on<=(now() at time zone 'Asia/Shanghai')::date then l.open_on end desc,l.open_on,l.created_at desc,l.id;
$$;
alter table public.home_notifications add column if not exists reply_id uuid references public.photo_replies(id);
alter table public.home_notifications add column if not exists letter_id uuid references public.time_letters(id) on delete cascade;
create or replace function public.seal_time_letter(p_id uuid,p_open_on date,p_title text,p_body text)
returns uuid language plpgsql security definer set search_path='' as $$
begin
 if public.is_home_member() is distinct from true then raise exception 'Forbidden';end if;
 if p_open_on is null or not isfinite(p_open_on) or p_open_on<=(now() at time zone 'Asia/Shanghai')::date then
  raise exception '请选择明天或以后的拆信日期';end if;
 insert into public.time_letters(id,owner_id,open_on,title,body)
 values (p_id,auth.uid(),p_open_on,btrim(p_title),btrim(p_body)) on conflict(id) do nothing;
 if found then
  insert into public.home_notifications(recipient_id,actor_id,section,source_id,letter_id,created_at)
   select m.id,auth.uid(),'diary',p_id,p_id,p_open_on::timestamp at time zone 'Asia/Shanghai'
   from public.members m where m.id<>auth.uid();
 elsif not exists(select 1 from public.time_letters where id=p_id and owner_id=auth.uid()
   and title=btrim(p_title) and body=btrim(p_body) and open_on=p_open_on) then
  raise exception 'Letter already sealed';
 end if;
 return p_id;
end;$$;
create or replace function public.recall_time_letter(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if public.is_home_member() is distinct from true then raise exception 'Forbidden';end if;
 delete from public.time_letters where id=p_id and owner_id=auth.uid() and open_on>(now() at time zone 'Asia/Shanghai')::date;
 if not found then raise exception '只能撤回自己尚未到期的信';end if;
end;$$;

create or replace function public.notice_photo_reply() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.deleted_at is not null then
  delete from public.home_notifications where reply_id=new.id;
 elsif new.published and (tg_op='INSERT' or not old.published) then
  insert into public.home_notifications(recipient_id,actor_id,section,source_id,reply_id)
   select id,new.owner_id,'photos',new.photo_id,new.id from public.members where id<>new.owner_id;
 end if;
 return new;
end;$$;
revoke all on function public.notice_photo_reply() from public,anon,authenticated;
drop trigger if exists notify_photo_replies on public.photo_replies;
create trigger notify_photo_replies after insert or update on public.photo_replies for each row execute function public.notice_photo_reply();
create or replace function public.remove_photo_reply(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if public.is_home_member() is distinct from true then raise exception 'Forbidden';end if;
 update public.photo_replies set deleted_at=now() where id=p_id and owner_id=auth.uid() and deleted_at is null;
 if not found then raise exception '只能删除自己的留言';end if;
 update public.voice_notes set deleted_at=now() where reply_id=p_id and deleted_at is null;
end;$$;

-- Preserve the visit snapshot so the list stays available after automatic read.
create or replace function public.unread_home_activity() returns jsonb language sql stable security invoker set search_path='' as $$
 with pending as (
   select * from public.home_notifications where recipient_id=auth.uid() and read_at is null and created_at<=now()
 ), firsts as (
   select distinct on (section) section,source_id,letter_id from pending order by section,created_at,id
 )
 select jsonb_build_object('as_of',now(),
  'counts',coalesce((select jsonb_object_agg(section,total) from (select section,count(distinct source_id) as total from pending group by section) n),'{}'::jsonb),
  'targets',coalesce((select jsonb_object_agg(section,source_id) from firsts),'{}'::jsonb),
  'mail_target',(select letter_id from firsts where section='diary'),
  'journal_updates',coalesce((select jsonb_agg(jsonb_build_object('id',source_id,'mail',mail) order by first_at,source_id)
    from (select source_id,min(created_at) as first_at,bool_or(letter_id is not null) as mail
     from pending where section='diary' group by source_id) j),'[]'::jsonb),
  'photo_updates',coalesce((select jsonb_agg(jsonb_build_object('id',source_id,'replies',replies) order by first_at,source_id)
    from (select source_id,min(created_at) as first_at,coalesce(array_agg(reply_id order by created_at,id) filter(where reply_id is not null),'{}'::uuid[]) as replies
     from pending where section='photos' group by source_id) u),'[]'::jsonb)
 );
$$;
revoke all on function public.leave_photo_reply(uuid,uuid,text,boolean,text),public.can_record_photo_reply(uuid),
 public.remove_photo_reply(uuid),public.seal_time_letter(uuid,date,text,text),public.time_mailbox(),public.recall_time_letter(uuid) from public,anon;
grant execute on function public.leave_photo_reply(uuid,uuid,text,boolean,text),public.can_record_photo_reply(uuid),
 public.remove_photo_reply(uuid),public.seal_time_letter(uuid,date,text,text),public.time_mailbox(),public.recall_time_letter(uuid) to authenticated;
do $$begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='photo_replies') then
  alter publication supabase_realtime add table public.photo_replies;
 end if;
end$$;
commit;
