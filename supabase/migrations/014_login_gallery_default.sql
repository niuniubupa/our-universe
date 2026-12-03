begin;
-- Explicitly requested: existing active photos and future uploads may appear on the login page.
alter table public.photos alter column login_visible set default true;
update public.photos set login_visible=true where deleted_at is null and not login_visible;
-- The homepage no longer treats any photo as a preferred cover.
update public.home_settings set cover_photo_id=null where id=1;
commit;
