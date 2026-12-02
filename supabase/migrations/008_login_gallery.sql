begin;
alter table public.photos add column if not exists login_visible boolean not null default false;
grant select(id,owner_id,ready,deleted_at,login_visible,created_at) on public.photos to service_role;
grant update(login_visible) on public.photos to authenticated;
commit;
