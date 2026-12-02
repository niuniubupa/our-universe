begin;
create table if not exists public.notification_preferences (
  user_id uuid primary key references public.members(id) on delete cascade,
  messages boolean not null default false,
  diaries boolean not null default false,
  plans boolean not null default false
);
alter table public.notification_preferences enable row level security;
revoke all on public.notification_preferences from anon,authenticated;
grant select,insert,update on public.notification_preferences to authenticated;
create policy notification_preferences_own on public.notification_preferences for all to authenticated
using(public.is_home_member() and user_id=(select auth.uid()))
with check(public.is_home_member() and user_id=(select auth.uid()));

create table if not exists public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.members(id) on delete cascade,
  kind text not null check(kind in ('messages','diaries','plans')),
  source_id uuid,
  plan_date date,
  dedupe_key text not null unique,
  due_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  state text not null default 'pending' check(state in ('pending','processing','sent','cancelled','failed')),
  attempts integer not null default 0,
  locked_at timestamptz,
  sent_at timestamptz
);
alter table public.notification_outbox enable row level security;
revoke all on public.notification_outbox from anon,authenticated;
grant all on public.notification_preferences,public.notification_outbox to service_role;
create index if not exists notification_due on public.notification_outbox(state,due_at);

create or replace function public.queue_home_notification() returns trigger
language plpgsql security definer set search_path='' as $$
declare target uuid; bucket text;
begin
  if TG_TABLE_NAME='messages' then
    bucket:=floor(extract(epoch from now())/300)::text;
    insert into public.notification_outbox(recipient_id,kind,source_id,dedupe_key,due_at)
    select m.id,'messages',new.id,'messages:'||m.id::text||':'||bucket,now()+interval '5 minutes'
    from public.members m join public.notification_preferences p on p.user_id=m.id
    where m.id<>new.owner_id and p.messages
    on conflict(dedupe_key) do nothing;
  elsif new.kind='diary' and not new.private and new.deleted_at is null then
    if TG_OP='UPDATE' then
      if not old.private then return new; end if;
    end if;
    insert into public.notification_outbox(recipient_id,kind,source_id,dedupe_key)
    select m.id,'diaries',new.id,'diary:'||m.id::text||':'||new.id::text
    from public.members m join public.notification_preferences p on p.user_id=m.id
    where m.id<>new.owner_id and p.diaries
    on conflict(dedupe_key) do nothing;
  end if;
  return new;
end; $$;
revoke all on function public.queue_home_notification() from public,anon,authenticated;
create trigger messages_email_queue after insert on public.messages for each row execute function public.queue_home_notification();
create trigger entries_email_queue after insert or update on public.entries for each row execute function public.queue_home_notification();

create or replace function public.claim_home_emails() returns setof public.notification_outbox
language plpgsql security definer set search_path='' as $$
declare local_day date := (now() at time zone 'Asia/Shanghai')::date;
begin
  -- A free paused project must not send a backlog of stale reminders on resume.
  update public.notification_outbox set state='cancelled'
  where state in ('pending','processing') and created_at<now()-interval '2 days';
  if (now() at time zone 'Asia/Shanghai')::time >= time '09:00' then
    insert into public.notification_outbox(recipient_id,kind,source_id,plan_date,dedupe_key)
    select p.user_id,'plans',e.id,e.event_date,'plan:'||p.user_id::text||':'||e.id::text||':'||e.event_date::text||':'||local_day::text
    from public.notification_preferences p cross join public.entries e
    where p.plans and e.kind in ('wish','anniversary') and not e.done and not e.private and e.deleted_at is null
      and e.event_date in (local_day,local_day+1)
    on conflict(dedupe_key) do nothing;
  end if;
  return query
  update public.notification_outbox q set state='processing',locked_at=now(),attempts=attempts+1
  where q.id in (
    select j.id from public.notification_outbox j
    where j.due_at<=now() and j.attempts<3 and
      (j.state='pending' or (j.state='processing' and j.locked_at<now()-interval '10 minutes'))
    order by j.due_at limit 4 for update skip locked
  ) returning q.*;
end; $$;
revoke all on function public.claim_home_emails() from public,anon,authenticated;
grant execute on function public.claim_home_emails() to service_role;
commit;
