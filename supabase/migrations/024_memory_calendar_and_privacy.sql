begin;
create or replace function public.hide_login_previews(p_ids uuid[]) returns integer
language plpgsql security definer set search_path='' as $$
declare hidden integer;
begin
 if public.is_home_member() is distinct from true then raise exception 'Forbidden'; end if;
 if coalesce(cardinality(p_ids),0) not between 1 and 100 then raise exception '请选择 1 到 100 张回忆'; end if;
 update public.photos set login_visible=false where id=any(p_ids) and ready and deleted_at is null and login_visible;
 get diagnostics hidden=row_count;
 return hidden;
end;$$;

-- A shared calendar never includes private writing, including the viewer's own.
-- An undated photo is not silently assigned its upload date.
create or replace function public.memory_dates(p_month date default null)
returns table(day date,cover_id uuid,media_count bigint,diary_count bigint,letter_count bigint,plan_count bigint)
language sql stable security invoker set search_path='' as $$
 with dates as (
  select p.taken_on as d,p.id as photo,'photo' as kind from public.photos p
   where p.ready and p.deleted_at is null and p.taken_on is not null
  union all
  select coalesce(e.event_date,(e.created_at at time zone 'Asia/Shanghai')::date),null,
   case when e.kind<>'diary' then 'plan' when starts_with(e.content,'<!--our-universe:letter:v1-->'||chr(10)) then 'letter' else 'diary' end
   from public.entries e where not e.private and e.deleted_at is null and (e.kind='diary' or e.event_date is not null)
  union all
  select l.open_on,null,'letter' from public.time_letters l
   where l.open_on<=(now() at time zone 'Asia/Shanghai')::date
 ), today as (select (now() at time zone 'Asia/Shanghai')::date as t)
 select d,(array_agg(photo order by photo) filter(where photo is not null))[1],count(photo),
   count(*) filter(where kind='diary'),count(*) filter(where kind='letter'),count(*) filter(where kind='plan')
 from dates cross join today where
  case when p_month is null then d<t and to_char(d,'MMDD')=to_char(t,'MMDD')
  else d>=date_trunc('month',p_month::timestamp)::date and d<(date_trunc('month',p_month::timestamp)+interval '1 month')::date end
 group by d order by d desc;
$$;
create or replace function public.shared_day_entries(p_day date)
returns table(id uuid,owner_id uuid,kind text,title text,content text,done boolean,created_at timestamptz)
language sql stable security invoker set search_path='' as $$
 select e.id,e.owner_id,e.kind,e.title,e.content,e.done,e.created_at
  from public.entries e where e.deleted_at is null and not e.private and (e.kind='diary' or e.event_date is not null)
  and coalesce(e.event_date,(e.created_at at time zone 'Asia/Shanghai')::date)=p_day
 union all
 select l.id,l.owner_id,'mail',l.title,l.body,false,l.created_at from public.time_letters l
  where l.open_on=p_day and l.open_on<=(now() at time zone 'Asia/Shanghai')::date
 order by created_at desc,id;
$$;

-- The earlier schema only kept a done flag. Retain the real completion instant
-- going forward and report the fallback explicitly for historical plans.
alter table public.entries add column if not exists completed_at timestamptz;
create or replace function public.record_plan_completion() returns trigger
language plpgsql set search_path='' as $$
begin
 if new.kind<>'diary' and new.done is distinct from old.done then
  new.completed_at=case when new.done then now() else null end;
 end if;
 return new;
end;$$;
revoke all on function public.record_plan_completion() from public,anon,authenticated;
drop trigger if exists plan_completion_time on public.entries;
create trigger plan_completion_time before update of done on public.entries for each row execute function public.record_plan_completion();

create or replace function public.year_in_memories(p_year integer) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare
 today date:=(now() at time zone 'Asia/Shanghai')::date;
 first_day date:=make_date(p_year,1,1);
 last_day date:=least(make_date(p_year,12,31),today);
 result jsonb;
begin
 if public.is_home_member() is distinct from true then raise exception 'Forbidden';end if;
 if p_year is null or first_day>today or p_year<1 then raise exception 'Invalid year';end if;
 with media as (
   select id,taken_on,province_code,content_type like 'video/%' as video from public.photos
   where ready and deleted_at is null and taken_on between first_day and last_day
 ), journals as (
   select case when starts_with(content,'<!--our-universe:letter:v1-->'||chr(10)) then 'letter' else 'diary' end as kind
    from public.entries where kind='diary' and deleted_at is null and not private
    and coalesce(event_date,(created_at at time zone 'Asia/Shanghai')::date) between first_day and last_day
   union all select 'letter' from public.time_letters where open_on between first_day and last_day
 ), plans as (
   select completed_at from public.entries where kind<>'diary' and done and deleted_at is null and not private
   and coalesce((completed_at at time zone 'Asia/Shanghai')::date,event_date,(created_at at time zone 'Asia/Shanghai')::date) between first_day and last_day
 ), peak as (
   select taken_on,count(*) as total from media where not video group by taken_on order by total desc,taken_on limit 1
 )
 select jsonb_build_object(
  'year',p_year,'until',last_day,
  'together',(select case when start_date is not null then greatest(0,last_day-greatest(first_day,start_date)+1) end from public.home_settings where id=1),
  'photos',count(*) filter(where not video),'videos',count(*) filter(where video),
  'provinces',count(distinct province_code),
  'diaries',(select count(*) from journals where kind='diary'),'letters',(select count(*) from journals where kind='letter'),
  'plans',(select count(*) from plans),'estimated_plans',(select count(*) from plans where completed_at is null),
  'peak_day',(select taken_on from peak),'peak_count',coalesce((select total from peak),0),
  'months',(select jsonb_agg(coalesce(m.n,0) order by month) from generate_series(1,12) month
   left join (select extract(month from taken_on)::integer as mon,count(*) n from media group by 1) m on m.mon=month),
  'covers',coalesce((select jsonb_agg(id order by taken_on desc) from
   (select distinct on (taken_on) id,taken_on from media where not video order by taken_on desc,id limit 3) samples),'[]'::jsonb)
 ) into result from media;
 return result;
end;$$;
revoke all on function public.hide_login_previews(uuid[]),public.memory_dates(date),public.shared_day_entries(date),public.year_in_memories(integer) from public,anon;
grant execute on function public.hide_login_previews(uuid[]),public.memory_dates(date),public.shared_day_entries(date),public.year_in_memories(integer) to authenticated;
commit;
