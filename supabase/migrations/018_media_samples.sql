begin;
create or replace function public.login_media_sample() returns table(id uuid,owner_id uuid,created_at timestamptz) language sql stable security invoker set search_path='' as $$
 with numbered as (select p.id,p.owner_id,p.created_at,row_number() over(order by p.created_at,p.id) as n,count(*) over() as total from public.photos p where p.ready and p.deleted_at is null and p.login_visible), picked as (
 select distinct on (floor((n-1)*120::numeric/greatest(total,1))) id,owner_id,created_at from numbered order by floor((n-1)*120::numeric/greatest(total,1)),md5(id::text||floor(extract(epoch from now())/180)::text)) select * from picked;
$$;
revoke all on function public.login_media_sample() from public,anon,authenticated;
grant execute on function public.login_media_sample() to service_role;
create or replace function public.province_media_counts() returns table(province_code text,total bigint) language sql stable security invoker set search_path='' as $$
 select p.province_code,count(*) from public.photos p where p.ready and p.deleted_at is null group by p.province_code;
$$;
revoke all on function public.province_media_counts() from public,anon;
grant execute on function public.province_media_counts() to authenticated;
create index if not exists photos_province_page on public.photos(province_code,created_at desc,id desc) where ready and deleted_at is null;
create or replace function public.province_media_page(p_province text,p_before_date date default null,p_before_created timestamptz default null,p_before_id uuid default null,p_limit integer default 25)
returns setof public.photos language sql stable security invoker set search_path='' as $$
 select p.* from public.photos p where p.province_code=p_province and p.ready and p.deleted_at is null and (
 p_before_created is null or
 (p_before_date is not null and (p.taken_on<p_before_date or p.taken_on is null or (p.taken_on=p_before_date and (p.created_at,p.id)<(p_before_created,p_before_id)))) or
 (p_before_date is null and p.taken_on is null and (p.created_at,p.id)<(p_before_created,p_before_id)))
 order by p.taken_on desc nulls last,p.created_at desc,p.id desc limit greatest(1,least(coalesce(p_limit,25),49));
$$;
revoke all on function public.province_media_page(text,date,timestamptz,uuid,integer) from public,anon;
grant execute on function public.province_media_page(text,date,timestamptz,uuid,integer) to authenticated;

commit;
