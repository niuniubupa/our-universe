begin;
-- Backend-only lookups. No additional grants to browser/anonymous roles.
grant select(id) on public.members to service_role;
grant select(id,private,deleted_at,done,event_date,kind) on public.entries to service_role;
commit;
