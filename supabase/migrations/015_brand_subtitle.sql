begin;
alter table public.home_settings add column if not exists brand_subtitle text not null default 'OUR LITTLE UNIVERSE' check(char_length(brand_subtitle) <= 60);
grant update(brand_subtitle) on public.home_settings to authenticated;
commit;
