begin;
-- Both members may manage login-gallery publicity without changing ownership.
create or replace function public.edit_photo_information(
 photo_id uuid, photo_caption text, photo_date date, photo_story text,
 photo_province text, photo_login_visible boolean default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare target public.photos; result uuid;
begin
 if public.is_home_member() is distinct from true then raise exception 'Home membership required'; end if;
 select * into target from public.photos where id=photo_id and ready and deleted_at is null for update;
 if not found then raise exception 'Photo not found'; end if;
 if length(photo_caption)>200 or length(photo_story)>5000 then raise exception 'Photo information too long'; end if;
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
