begin;
-- Optional byte comparison for uploads. Old photos retain a null digest.
alter table public.photos add column if not exists file_sha256 text check(file_sha256 ~ '^[0-9a-f]{64}$');
grant update(file_sha256) on public.photos to authenticated;
create index if not exists ready_photo_sizes on public.photos(size) where ready and deleted_at is null;

-- A single pending hug per recipient. Multiple taps before their next visit
-- coalesce. A receipt may never clear a newer hug or another member's hug.
create table if not exists public.home_hugs(
 recipient_id uuid primary key references public.members(id) on delete cascade,
 sender_id uuid not null references public.members(id) on delete cascade,
 id uuid not null default gen_random_uuid(),
 check(recipient_id<>sender_id)
);
alter table public.home_hugs enable row level security;
revoke all on public.home_hugs from public,anon,authenticated;

create or replace function public.send_home_hug() returns void
 language plpgsql security definer set search_path='' as $$
begin
 if public.is_home_member() is distinct from true then raise exception 'Forbidden';end if;
 insert into public.home_hugs(recipient_id,sender_id)
 select m.id,auth.uid() from public.members m where m.id<>auth.uid()
 on conflict(recipient_id) do update set id=excluded.id,sender_id=excluded.sender_id;
 if not found then raise exception '另一位成员还没有加入小家';end if;
end;$$;
create or replace function public.home_surprises() returns jsonb
 language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'hug',(select id from public.home_hugs where recipient_id=auth.uid()),
  'last_photo',(select max(created_at) from public.photos where ready and deleted_at is null)
 ) where public.is_home_member();
$$;
create or replace function public.receive_home_hug(p_id uuid) returns void
 language sql security definer set search_path='' as $$
 delete from public.home_hugs where id=p_id and recipient_id=auth.uid() and public.is_home_member();
$$;
revoke all on function public.send_home_hug(),public.receive_home_hug(uuid),public.home_surprises() from public,anon;
grant execute on function public.send_home_hug(),public.receive_home_hug(uuid),public.home_surprises() to authenticated;
commit;
