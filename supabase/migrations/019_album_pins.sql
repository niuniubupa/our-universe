begin;
alter table public.photos add column if not exists pinned_at timestamptz;
create index if not exists photos_pinned_album on public.photos(pinned_at desc,id) where pinned_at is not null and ready and deleted_at is null;
create or replace function public.set_photo_pinned(photo_id uuid,pinned boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if public.is_home_member() is distinct from true then raise exception 'Home membership required';end if;
 if pinned is null then raise exception 'Pin state required';end if;
 update public.photos set pinned_at=case when pinned then coalesce(pinned_at,now()) else null end
 where id=photo_id and ready and deleted_at is null returning id into result;
 if result is null then raise exception 'Photo not found';end if;
 return result;
end;$$;
revoke all on function public.set_photo_pinned(uuid,boolean) from public,anon;
grant execute on function public.set_photo_pinned(uuid,boolean) to authenticated;
commit;
