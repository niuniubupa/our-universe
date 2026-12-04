begin;
alter table public.photos drop constraint if exists photos_content_type_check;
alter table public.photos drop constraint if exists photos_size_check;
alter table public.photos add column if not exists duration real;
alter table public.photos drop constraint if exists photos_media_format_check;
alter table public.photos add constraint photos_media_format_check check(
 (content_type in ('image/jpeg','image/png','image/webp') and size between 1 and 20971520 and duration is null)
 or (content_type in ('video/mp4','video/webm','video/quicktime') and size between 1 and 104857600 and duration>0 and duration<=600 and duration is not null)
);
grant insert(duration) on public.photos to authenticated;
commit;
