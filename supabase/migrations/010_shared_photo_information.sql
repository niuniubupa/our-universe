begin;
alter table public.photos alter column province_code set default '320000';
-- Share only descriptive metadata. File ownership and deletion policies stay unchanged.
create or replace function public.edit_photo_information(
 photo_id uuid, photo_caption text, photo_date date, photo_story text,
 photo_province text, photo_login_visible boolean default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare target public.photos; result uuid;
begin
 if not public.is_home_member() then raise exception 'Home membership required'; end if;
 select * into target from public.photos where id=photo_id and ready and deleted_at is null for update;
 if not found then raise exception 'Photo not found'; end if;
 if length(photo_caption)>200 or length(photo_story)>5000 then raise exception 'Photo information too long'; end if;
 if photo_login_visible is not null and target.owner_id<>auth.uid() then raise exception 'Only uploader can change login gallery visibility'; end if;
 update public.photos set caption=coalesce(photo_caption,''),taken_on=photo_date,
 story=coalesce(photo_story,''),province_code=nullif(photo_province,''),
 login_visible=coalesce(photo_login_visible,target.login_visible)
 where id=photo_id returning id into result;
 return result;
end;
$$;
revoke all on function public.edit_photo_information(uuid,text,date,text,text,boolean) from public,anon;
grant execute on function public.edit_photo_information(uuid,text,date,text,text,boolean) to authenticated;
commit;
