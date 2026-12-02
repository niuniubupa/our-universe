begin;
-- Shared completion only; original author-only editing rules remain unchanged.
create or replace function public.set_plan_done(plan_id uuid, completed boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_home_member() then raise exception 'Forbidden'; end if;
  update public.entries set done = completed where id=plan_id and kind in ('wish','anniversary') and not private and deleted_at is null;
  if not found then raise exception 'Plan not found'; end if;
end; $$;
revoke all on function public.set_plan_done(uuid,boolean) from public,anon;
grant execute on function public.set_plan_done(uuid,boolean) to authenticated;
commit;
