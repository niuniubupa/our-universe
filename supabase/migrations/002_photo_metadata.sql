-- Additive upgrade: keeps existing photos, original files and upload timestamps.
-- Run this file in SQL Editor on an existing project; do NOT rerun 001_initial.sql.
begin;
alter table public.photos add column if not exists taken_on date;
alter table public.photos add column if not exists story text not null default ''
  check (length(story) <= 5000);
grant update(taken_on,story) on public.photos to authenticated;
create index if not exists photos_taken_on on public.photos(taken_on desc nulls last,created_at desc);
commit;
