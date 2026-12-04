begin;
create or replace function public.album_page(p_before_date date default null,p_before_created timestamptz default null,p_before_id uuid default null,p_limit integer default 25)
returns setof public.photos language sql stable security invoker set search_path='' as $$
 select p.* from public.photos p where p.ready and p.deleted_at is null and (
 p_before_created is null or
 (p_before_date is not null and (p.taken_on<p_before_date or p.taken_on is null or (p.taken_on=p_before_date and (p.created_at,p.id)<(p_before_created,p_before_id)))) or
 (p_before_date is null and p.taken_on is null and (p.created_at,p.id)<(p_before_created,p_before_id)))
 order by p.taken_on desc nulls last,p.created_at desc,p.id desc limit greatest(1,least(coalesce(p_limit,25),49));
$$;
revoke all on function public.album_page(date,timestamptz,uuid,integer) from public,anon;
grant execute on function public.album_page(date,timestamptz,uuid,integer) to authenticated;
create index if not exists photos_album_cursor on public.photos(taken_on desc nulls last,created_at desc,id desc) where ready and deleted_at is null;
create or replace function public.home_media_sample(p_limit integer default 72) returns setof public.photos language sql stable security invoker set search_path='' as $$
 with numbered as (select p.id,row_number() over(order by p.created_at,p.id) as n,count(*) over() as total from public.photos p where p.ready and p.deleted_at is null), picked as (
 select distinct on (floor((n-1)*greatest(1,least(coalesce(p_limit,72),100))::numeric/greatest(total,1))) id from numbered order by floor((n-1)*greatest(1,least(coalesce(p_limit,72),100))::numeric/greatest(total,1)),md5(id::text||floor(extract(epoch from now())/180)::text))
 select p.* from public.photos p join picked q using(id);
$$;
revoke all on function public.home_media_sample(integer) from public,anon;
grant execute on function public.home_media_sample(integer) to authenticated;
commit;
