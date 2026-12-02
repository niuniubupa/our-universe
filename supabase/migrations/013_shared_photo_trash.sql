begin;
-- Both members can manage the shared album without changing ownership or files.
create or replace function public.set_photo_archived(photo_id uuid,archived boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if not public.is_home_member() then raise exception 'Home membership required';end if;
 if archived is null then raise exception 'Archive state required';end if;
 update public.photos set deleted_at=case when archived then coalesce(deleted_at,now()) else null end
 where id=photo_id and ready returning id into result;
 if result is null then raise exception 'Photo not found';end if;
 return result;
end;$$;
revoke all on function public.set_photo_archived(uuid,boolean) from public,anon;
grant execute on function public.set_photo_archived(uuid,boolean) to authenticated;
commit;
