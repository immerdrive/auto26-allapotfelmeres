-- Ellenőrzés az `auto26-dev` projekten (NEM éleshez). Minden visszagördül. Kitalált adatok.
begin;
insert into auth.users (id, instance_id, aud, role, email) values
 ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','a@example.invalid'),
 ('00000000-0000-0000-0000-0000000000c3','00000000-0000-0000-0000-000000000000','authenticated','authenticated','s@example.invalid'),
 ('00000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','i1@example.invalid'),
 ('00000000-0000-0000-0000-0000000000b3','00000000-0000-0000-0000-000000000000','authenticated','authenticated','i2@example.invalid');
update public.profiles set role='admin' where user_id='00000000-0000-0000-0000-0000000000a1';
update public.profiles set role='sales' where user_id='00000000-0000-0000-0000-0000000000c3';

-- adminként: járművek, projekt, pénzügy
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}',true);
insert into public.vehicles (id, vin, plate, make, model) values
 ('11111111-1111-1111-1111-111111111111','TESTVAN0000000001','TST-001','Teszt','Egy'),
 ('22222222-2222-2222-2222-222222222222','TESTVAN0000000002','TST-002','Teszt','Kettő');
insert into public.projects (id, vehicle_id, owner_id, consignment_start, consignment_until) values
 ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-0000000000b2','2026-01-01','2026-02-15'),
 ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','22222222-2222-2222-2222-222222222222',null,'2026-01-01','2026-02-01');
insert into public.project_finance (project_id, expert_price, fee_kind, fee_value) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 3000000, 'percent', 8);

do $$ begin
  begin insert into public.vehicles (vin) values ('TESTVAN0000000001'); assert false, 'duplikált VIN át ment'; exception when unique_violation then null; end;
  begin insert into public.vehicles (vin) values ('TESTVAN000000000I'); assert false, 'I betűs VIN át ment'; exception when check_violation then null; end;
  begin insert into public.project_finance (project_id, fee_kind, fee_value) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','percent',150); assert false, 'százalék > 100 át ment'; exception when check_violation then null; end;
  begin update public.projects set consignment_until = '2025-01-01' where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'; assert false, 'lejárat a kezdet előtt át ment'; exception when check_violation then null; end;
end $$;

-- értékesítő: lát mindent, pénzügyet nem
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}',true);
do $$ begin
  assert (select count(*) from public.projects) = 2, 'sales látja a projekteket';
  assert (select count(*) from public.project_finance) = 0, 'sales nem látja a pénzügyet';
  insert into public.project_events (project_id, type, text) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','note','teszt');
end $$;

-- felmérő 1 (felelős az 'aaaa' projekten): csak a sajátját látja, nem írhat projektet
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}',true);
do $$ declare n int; begin
  assert (select count(*) from public.projects) = 1, 'felmérő csak a sajátját látja';
  assert (select count(*) from public.vehicles) = 1, 'felmérő csak a saját járművét látja';
  assert (select count(*) from public.project_finance) = 0, 'felmérő nem látja a pénzügyet';
  assert (select count(*) from public.project_events) = 1, 'felmérő látja a saját projekt naplóját';
  begin insert into public.projects (vehicle_id) values ('11111111-1111-1111-1111-111111111111'); assert false, 'felmérő projektet hozott létre'; exception when insufficient_privilege then null; end;
  update public.projects set next_step = 'x' where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'; get diagnostics n = row_count; assert n = 0, 'felmérő nem módosíthat';
  update public.project_events set text = 'átírva'; get diagnostics n = row_count; assert n = 0, 'napló nem írható át';
end $$;

-- felmérő 2: semmit nem lát
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000b3","role":"authenticated"}',true);
do $$ begin
  assert (select count(*) from public.projects) = 0, 'idegen felmérő semmit nem lát';
  assert (select count(*) from public.project_events) = 0, 'idegen felmérő nem látja a naplót';
end $$;
rollback;
