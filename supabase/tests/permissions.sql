-- Run after migration, in SQL Editor as project owner. All fixtures are rolled back.
begin;
insert into auth.users(id,email) values
 ('00000000-0000-4000-8000-000000000001','rls-a@example.invalid'),
 ('00000000-0000-4000-8000-000000000002','rls-b@example.invalid'),
 ('00000000-0000-4000-8000-000000000003','rls-outsider@example.invalid');
-- Slots might already be occupied; move existing members out only inside this test transaction.
-- Instead, abort with a clear message when real members exist; run before provisioning them.
do $$ begin if exists(select 1 from public.members) then raise exception 'Run before adding real members; this transaction must be rolled back.'; end if; end $$;
insert into public.members(id,slot,display_name) values
 ('00000000-0000-4000-8000-000000000001',1,'A'),
 ('00000000-0000-4000-8000-000000000002',2,'B');
insert into public.entries(owner_id,kind,title,private) values
 ('00000000-0000-4000-8000-000000000001','diary','private A',true),
 ('00000000-0000-4000-8000-000000000002','diary','private B',true),
 ('00000000-0000-4000-8000-000000000002','diary','shared B',false);
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$ begin
 if (select count(*) from public.entries) <> 2 then raise exception 'Private diary isolation failed'; end if;
 if exists(select 1 from public.entries where title = 'private B') then raise exception 'Partner private diary leaked'; end if;
 begin
   insert into public.messages(owner_id,content) values('00000000-0000-4000-8000-000000000002','forged author');
   raise exception 'Forged author was accepted';
 exception when insufficient_privilege then null; end;
 begin
   update public.members set slot = 2 where id = '00000000-0000-4000-8000-000000000001';
   raise exception 'Member slot was writable';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
 if (select count(*) from public.members) <> 0 or (select count(*) from public.entries) <> 0 then raise exception 'Outsider can read home'; end if;
 begin
   insert into public.messages(owner_id,content) values('00000000-0000-4000-8000-000000000003','intrusion');
   raise exception 'Outsider can write';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
select 'Permission checks passed; all fixtures rolled back' as result;
