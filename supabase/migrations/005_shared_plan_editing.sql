begin;
-- Both approved members may maintain shared plans. Diary policies are unchanged.
drop policy if exists entries_shared_plan_update on public.entries;
create policy entries_shared_plan_update on public.entries for update to authenticated
using(public.is_home_member() and kind in ('wish','anniversary') and not private)
with check(public.is_home_member() and kind in ('wish','anniversary') and not private);
commit;
