begin;
create or replace function public.unread_home_activity() returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('as_of',now(),
 'counts',coalesce((select jsonb_object_agg(section,total) from (select section,count(distinct source_id) as total from public.home_notifications where recipient_id=auth.uid() and read_at is null group by section) n),'{}'::jsonb),
 'targets',coalesce((select jsonb_object_agg(section,source_id) from (select distinct on (section) section,source_id from public.home_notifications where recipient_id=auth.uid() and read_at is null order by section,created_at,id) n),'{}'::jsonb));
$$;
commit;
