-- Run once in the Supabase SQL Editor. No passwords or OSS secrets belong here.
begin;
create table public.members (
  id uuid primary key references auth.users(id) on delete cascade,
  slot smallint not null unique check (slot in (1, 2)),
  display_name text not null check (length(trim(display_name)) between 1 and 20)
);

create function public.is_home_member() returns boolean language sql stable security definer
set search_path = '' as $$ select exists(select 1 from public.members where id = (select auth.uid())); $$;
revoke all on function public.is_home_member() from public, anon;
grant execute on function public.is_home_member() to authenticated;

create table public.home_settings (
  id smallint primary key check(id = 1),
  title text not null default '我们的小宇宙' check(length(trim(title)) between 1 and 30),
  start_date date
);
insert into public.home_settings(id) values (1);

create table public.entries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.members(id),
  kind text not null check(kind in ('diary','wish','anniversary')),
  title text not null check(length(trim(title)) between 1 and 100),
  content text not null default '' check(length(content) <= 20000),
  event_date date,
  private boolean not null default false,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  check(kind = 'diary' or private = false),
  check(kind <> 'anniversary' or event_date is not null)
);
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.members(id),
  content text not null check(length(trim(content)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create table public.photos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.members(id),
  caption text not null default '' check(length(caption) <= 200),
  content_type text not null check(content_type in ('image/jpeg','image/png','image/webp')),
  size integer not null check(size between 1 and 20971520),
  preview_size integer not null check(preview_size between 1 and 4194304),
  ready boolean not null default false,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index entries_created on public.entries(created_at desc);
create index messages_created on public.messages(created_at desc);
create index photos_created on public.photos(created_at desc);

alter table public.members enable row level security;
alter table public.home_settings enable row level security;
alter table public.entries enable row level security;
alter table public.messages enable row level security;
alter table public.photos enable row level security;

revoke all on public.members,public.home_settings,public.entries,public.messages,public.photos from anon,authenticated;
grant select on public.members,public.home_settings,public.entries,public.messages,public.photos to authenticated;
grant update(display_name) on public.members to authenticated;
grant update(title,start_date) on public.home_settings to authenticated;
grant insert(id,owner_id,kind,title,content,event_date,private) on public.entries to authenticated;
grant update(title,content,event_date,private,deleted_at) on public.entries to authenticated;
grant insert(id,owner_id,content) on public.messages to authenticated;
grant insert(id,owner_id,caption,content_type,size,preview_size) on public.photos to authenticated;
grant update(caption,ready,deleted_at) on public.photos to authenticated;

create policy members_read on public.members for select to authenticated using(public.is_home_member());
create policy members_name on public.members for update to authenticated using(id = (select auth.uid())) with check(id = (select auth.uid()));
create policy settings_read on public.home_settings for select to authenticated using(public.is_home_member());
create policy settings_update on public.home_settings for update to authenticated using(public.is_home_member()) with check(public.is_home_member());
create policy entries_read on public.entries for select to authenticated using(public.is_home_member() and (not private or owner_id = (select auth.uid())));
create policy entries_insert on public.entries for insert to authenticated with check(public.is_home_member() and owner_id = (select auth.uid()));
create policy entries_update on public.entries for update to authenticated using(public.is_home_member() and owner_id = (select auth.uid())) with check(public.is_home_member() and owner_id = (select auth.uid()));
create policy messages_read on public.messages for select to authenticated using(public.is_home_member());
create policy messages_insert on public.messages for insert to authenticated with check(public.is_home_member() and owner_id = (select auth.uid()));
create policy photos_read on public.photos for select to authenticated using(public.is_home_member() and (ready or owner_id = (select auth.uid())));
create policy photos_insert on public.photos for insert to authenticated with check(public.is_home_member() and owner_id = (select auth.uid()));
create policy photos_update on public.photos for update to authenticated using(public.is_home_member() and owner_id = (select auth.uid())) with check(public.is_home_member() and owner_id = (select auth.uid()));

-- Both members can finish a shared wish, without editing each other's diary.
create function public.set_wish_done(wish_id uuid, completed boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_home_member() then raise exception 'Forbidden'; end if;
  update public.entries set done = completed where id = wish_id and kind = 'wish' and not private and deleted_at is null;
  if not found then raise exception 'Wish not found'; end if;
end; $$;
revoke all on function public.set_wish_done(uuid,boolean) from public,anon;
grant execute on function public.set_wish_done(uuid,boolean) to authenticated;

alter publication supabase_realtime add table public.messages,public.entries,public.photos;
commit;
