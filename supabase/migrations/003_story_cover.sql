begin;
alter table public.home_settings add column if not exists cover_photo_id uuid references public.photos(id) on delete set null;
alter table public.home_settings add column if not exists cover_line text not null default '' check(length(cover_line) <= 120);
grant update(cover_photo_id,cover_line) on public.home_settings to authenticated;
commit;
