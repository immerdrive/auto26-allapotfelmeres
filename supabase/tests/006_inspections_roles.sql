-- Ellenőrzés az `auto26-dev` projekten (NEM éleshez). Minden visszagördül. Kitalált adatok.
begin;
insert into auth.users (id, instance_id, aud, role, email) values
 ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','a@example.invalid'),
 ('00000000-0000-0000-0000-0000000000c3','00000000-0000-0000-0000-000000000000','authenticated','authenticated','s@example.invalid'),
 ('00000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','i1@example.invalid');
update public.profiles set role='admin' where user_id='00000000-0000-0000-0000-0000000000a1';
update public.profiles set role='sales' where user_id='00000000-0000-0000-0000-0000000000c3';
-- profil nélküli felhasználó: töröljük a trigger által adott profilt
insert into auth.users (id, instance_id, aud, role, email) values ('00000000-0000-0000-0000-0000000000d4','00000000-0000-0000-0000-000000000000','authenticated','authenticated','n@example.invalid');
delete from public.profiles where user_id = '00000000-0000-0000-0000-0000000000d4';

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}',true);
insert into public.inspections (id, plate, data, updated) values ('t1', 'TST-001', '{}', 1);     -- felmérő létrehoz
update public.inspections set updated = 2, deleted = true where id = 't1';                          -- puha törlés = módosítás
update public.inspections set deleted = false, updated = 3 where id = 't1';
do $$ begin assert (select count(*) from public.inspections where id = 't1') = 1, 'felmérő olvas és ír'; end $$;

select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}',true);
do $$ declare n int; begin
  assert (select count(*) from public.inspections where id = 't1') = 1, 'sales olvas';
  begin insert into public.inspections (id, plate, data, updated) values ('t2', 'X', '{}', 1); assert false, 'sales felmérést hozott létre'; exception when insufficient_privilege then null; end;
  update public.inspections set updated = 9 where id = 't1'; get diagnostics n = row_count; assert n = 0, 'sales nem módosíthat';
end $$;

select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}',true);
do $$ begin
  insert into public.inspections (id, plate, data, updated) values ('t3', 'ADM', '{}', 1);
  assert (select count(*) from public.inspections) >= 2, 'admin olvas és ír';
end $$;

-- profil nélküli felhasználó: semmi
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000d4","role":"authenticated"}',true);
do $$ begin
  assert (select count(*) from public.inspections) = 0, 'profil nélküli nem olvas';
  begin insert into public.inspections (id, plate, data, updated) values ('t4', 'X', '{}', 1); assert false, 'profil nélküli írt'; exception when insufficient_privilege then null; end;
end $$;

reset role; set local role anon; select set_config('request.jwt.claims','{"role":"anon"}',true);
do $$ begin assert (select count(*) from public.inspections) = 0, 'anon nem olvas'; end $$;
rollback;
