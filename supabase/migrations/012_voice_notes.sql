begin;
create table if not exists public.voice_notes(
 id uuid primary key,
 owner_id uuid not null references public.members(id),
 photo_id uuid references public.photos(id),
 entry_id uuid references public.entries(id),
 content_type text not null check(content_type in ('audio/webm','audio/mp4','audio/ogg')),
 size integer not null check(size between 1 and 8388608),
 duration real not null check(duration>0 and duration<=180),
 ready boolean not null default false,
 created_at timestamptz not null default now(),
 deleted_at timestamptz,
 check(num_nonnulls(photo_id,entry_id)=1)
);
create unique index if not exists one_photo_voice on public.voice_notes(photo_id) where ready and deleted_at is null;
create unique index if not exists one_diary_voice on public.voice_notes(entry_id) where ready and deleted_at is null;
create or replace function public.can_edit_voice_target(photo uuid, entry uuid) returns boolean language sql stable security definer set search_path='' as $$
 select public.is_home_member() and ((photo is not null and entry is null and exists(select 1 from public.photos where id=photo and ready and deleted_at is null))
 or (entry is not null and photo is null and exists(select 1 from public.entries where id=entry and kind='diary' and owner_id=auth.uid() and deleted_at is null)))
$$;
revoke all on function public.can_edit_voice_target(uuid,uuid) from public,anon;
grant execute on function public.can_edit_voice_target(uuid,uuid) to authenticated;
alter table public.voice_notes enable row level security;
revoke all on public.voice_notes from public,anon,authenticated;
grant select on public.voice_notes to authenticated;
grant insert(id,owner_id,photo_id,entry_id,content_type,size,duration) on public.voice_notes to authenticated;
grant select,update on public.voice_notes to service_role;
drop policy if exists voice_read on public.voice_notes;
create policy voice_read on public.voice_notes for select to authenticated using(public.is_home_member() and deleted_at is null and (ready or owner_id=auth.uid()) and
 ((photo_id is not null and exists(select 1 from public.photos where id=photo_id and ready and deleted_at is null)) or
 (entry_id is not null and exists(select 1 from public.entries where id=entry_id and kind='diary' and deleted_at is null and (not private or owner_id=auth.uid())))));
drop policy if exists voice_insert on public.voice_notes;
create policy voice_insert on public.voice_notes for insert to authenticated with check(owner_id=auth.uid() and public.can_edit_voice_target(photo_id,entry_id));

create or replace function public.complete_voice_note(voice_id uuid,actor uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare note public.voice_notes;
begin
 if not exists(select 1 from public.members where id=actor) then raise exception 'Forbidden';end if;
 select * into note from public.voice_notes where id=voice_id and owner_id=actor and deleted_at is null;
 if not found then raise exception 'Voice not found';end if;
 if note.photo_id is not null then
  perform 1 from public.photos where id=note.photo_id and ready and deleted_at is null for update;
 else
  perform 1 from public.entries where id=note.entry_id and owner_id=actor and kind='diary' and deleted_at is null for update;
 end if;
 if not found then raise exception 'Target not editable';end if;
 if note.ready then return note.id;end if;
 update public.voice_notes set deleted_at=now() where id<>note.id and ready and deleted_at is null and (photo_id=note.photo_id or entry_id=note.entry_id);
 update public.voice_notes set ready=true where id=note.id;
 return note.id;
end;$$;
revoke all on function public.complete_voice_note(uuid,uuid) from public,anon,authenticated;
grant execute on function public.complete_voice_note(uuid,uuid) to service_role;

create or replace function public.remove_voice_note(photo uuid,entry uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.can_edit_voice_target(photo,entry) then raise exception 'Target not editable';end if;
 if photo is not null then perform 1 from public.photos where id=photo for update;
 else perform 1 from public.entries where id=entry for update;end if;
 update public.voice_notes set deleted_at=now() where ready and deleted_at is null and (photo_id=photo or entry_id=entry);
end;$$;
revoke all on function public.remove_voice_note(uuid,uuid) from public,anon;
grant execute on function public.remove_voice_note(uuid,uuid) to authenticated;
do $$begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='voice_notes') then
  alter publication supabase_realtime add table public.voice_notes;
 end if;
end$$;
commit;
