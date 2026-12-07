begin;
create table if not exists public.home_notifications(
 id uuid primary key default gen_random_uuid(),recipient_id uuid not null references public.members(id) on delete cascade,
 actor_id uuid not null references public.members(id) on delete cascade,section text not null check(section in ('photos','diary','plans','chat')),
 source_id uuid not null,created_at timestamptz not null default now(),read_at timestamptz,check(recipient_id<>actor_id)
);
alter table public.home_notifications enable row level security;
revoke all on public.home_notifications from public,anon,authenticated;
grant select on public.home_notifications to authenticated;
create policy notifications_read on public.home_notifications for select to authenticated using(recipient_id=(select auth.uid()) and public.is_home_member());
create index if not exists notifications_unread on public.home_notifications(recipient_id,section,created_at) where read_at is null;
create or replace function public.notify_home_activity() returns trigger language plpgsql security definer set search_path='' as $$
declare target text;actor uuid;
begin
 if tg_table_name='photos' then
  if not new.ready or new.deleted_at is not null then
   delete from public.home_notifications where source_id=new.id and section='photos';return new;
  end if;
  if tg_op='UPDATE' then if old.ready then return new;end if;end if;
  target:='photos';actor:=new.owner_id;
 elsif tg_table_name='entries' then
  if new.private or new.deleted_at is not null then
   delete from public.home_notifications where source_id=new.id and section in ('diary','plans');return new;
  end if;
  if tg_op='UPDATE' then
   if (new.title,new.content,new.event_date,new.done,new.private,new.deleted_at) is not distinct from (old.title,old.content,old.event_date,old.done,old.private,old.deleted_at) then return new;end if;
  end if;
  target:=case when new.kind='diary' then 'diary' else 'plans' end;actor:=coalesce(auth.uid(),new.owner_id);
 else target:='chat';actor:=new.owner_id;
 end if;
 if not exists(select 1 from public.members where id=actor) then return new;end if;
 insert into public.home_notifications(recipient_id,actor_id,section,source_id) select id,actor,target,new.id from public.members where id<>actor;
 return new;
end;$$;
revoke all on function public.notify_home_activity() from public,anon,authenticated;
create trigger home_photo_notice after insert or update on public.photos for each row execute function public.notify_home_activity();
create trigger home_entry_notice after insert or update on public.entries for each row execute function public.notify_home_activity();
create trigger home_message_notice after insert on public.messages for each row execute function public.notify_home_activity();
create or replace function public.unread_home_activity() returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('as_of',now(),'counts',coalesce((select jsonb_object_agg(section,total) from (select section,count(distinct source_id) as total from public.home_notifications where recipient_id=auth.uid() and read_at is null group by section) n),'{}'::jsonb));
$$;
create or replace function public.read_home_activity(p_section text,p_before timestamptz) returns void language plpgsql security definer set search_path='' as $$
begin
 if public.is_home_member() is distinct from true then raise exception 'Forbidden';end if;
 if p_section not in ('photos','diary','plans','chat') or p_before is null then raise exception 'Invalid read marker';end if;
 update public.home_notifications set read_at=now() where recipient_id=auth.uid() and section=p_section and read_at is null and created_at<=least(p_before,now());
end;$$;
revoke all on function public.unread_home_activity(),public.read_home_activity(text,timestamptz) from public,anon;
grant execute on function public.unread_home_activity(),public.read_home_activity(text,timestamptz) to authenticated;
do $$begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='home_notifications') then alter publication supabase_realtime add table public.home_notifications;end if;
end$$;
commit;
