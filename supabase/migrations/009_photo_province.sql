begin;
alter table public.photos add column if not exists province_code text constraint photos_province_code_check check (province_code is null or province_code in ('110000','120000','130000','140000','150000','210000','220000','230000','310000','320000','330000','340000','350000','360000','370000','410000','420000','430000','440000','450000','460000','500000','510000','520000','530000','540000','610000','620000','630000','640000','650000','710000','810000','820000'));
grant update(province_code) on public.photos to authenticated;
create index if not exists photos_province_ready on public.photos(province_code) where ready=true and deleted_at is null;
comment on column public.photos.province_code is 'Optional province-level location selected by the uploader; no GPS coordinates.';
commit;
