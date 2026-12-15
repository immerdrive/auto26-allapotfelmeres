-- Ellenőrzés az `auto26-dev` projekten (NEM éleshez). Minden visszagördül. Kitalált adatok.
begin;
insert into auth.users (id, instance_id, aud, role, email) values
 ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','a@example.invalid'),
 ('00000000-0000-0000-0000-0000000000c3','00000000-0000-0000-0000-000000000000','authenticated','authenticated','s@example.invalid'),
 ('00000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','i1@example.invalid');
update public.profiles set role='admin' where user_id='00000000-0000-0000-0000-0000000000a1';
update public.profiles set role='sales' where user_id='00000000-0000-0000-0000-0000000000c3';

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}',true);
insert into public.vehicles (id, vin) values ('11111111-1111-1111-1111-111111111111','TESTVAN0000000001');
insert into public.contacts (id, kind, name) values ('c1c1c1c1-0000-0000-0000-000000000001','seller','Teszt Eladó'), ('c3c3c3c3-0000-0000-0000-000000000003','buyer','Teszt Vevő');
insert into public.projects (id, vehicle_id, seller_id) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','11111111-1111-1111-1111-111111111111','c1c1c1c1-0000-0000-0000-000000000001');
insert into public.costs (project_id, type, amount) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','Mosás',15000);
insert into public.templates (id, kind, name, body) values ('dddddddd-dddd-dddd-dddd-dddddddddddd','consignment','Teszt bizományi','Szöveg {{név}}');
insert into public.listings (project_id, portal) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','hasznaltauto');

do $$ begin
  begin insert into public.costs (project_id, type, amount) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','x',-1); assert false, 'negatív összeg át ment'; exception when check_violation then null; end;
  begin insert into public.costs (project_id, type, amount) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','  ',1); assert false, 'üres típus át ment'; exception when check_violation then null; end;
  -- adásvételi szerződés vevő nélkül nem véglegesíthető
  begin insert into public.contracts (project_id, kind, status) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','sale','final'); assert false, 'vevő nélküli adásvételi át ment'; exception when check_violation then null; end;
  insert into public.contracts (id, project_id, kind, seller_id, status, body, fields) values
    ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','consignment','c1c1c1c1-0000-0000-0000-000000000001','final','Szöveg Teszt Elek','{"a":1}');
  update public.contracts set status = 'signed', signed_at = now() where id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
  begin update public.contracts set body = 'átírva' where id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'; assert false, 'aláírt szerződés szövege átírható'; exception when check_violation then null; end;
  begin update public.contracts set deleted = true where id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'; assert false, 'aláírt szerződés törölhető'; exception when check_violation then null; end;
  update public.contracts set status = 'void' where id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';   -- érvényteleníthető
end $$;

-- értékesítő: szerződés, hirdetés, sablon olvasás igen; költség nem; sablont nem ír
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}',true);
do $$ declare n int; begin
  assert (select count(*) from public.contracts) = 1, 'sales látja a szerződést';
  assert (select count(*) from public.listings) = 1, 'sales látja a hirdetést';
  assert (select count(*) from public.templates) = 1, 'sales látja a sablont';
  assert (select count(*) from public.costs) = 0, 'sales nem látja a költséget';
  begin insert into public.costs (project_id, type, amount) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','x',1); assert false, 'sales költséget írt'; exception when insufficient_privilege then null; end;
  update public.templates set name = 'átírva'; get diagnostics n = row_count; assert n = 0, 'sales nem módosíthat sablont';
end $$;

-- felmérő: semmit nem lát
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}',true);
do $$ begin
  assert (select count(*) from public.contracts) = 0 and (select count(*) from public.listings) = 0
     and (select count(*) from public.templates) = 0 and (select count(*) from public.costs) = 0, 'felmérő semmit nem lát';
end $$;

-- névtelen: egyik táblához sincs joga
reset role; set local role anon; select set_config('request.jwt.claims','{"role":"anon"}',true);
do $$ begin
  begin perform 1 from public.costs; assert false, 'anon olvasta a költséget'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.contracts; assert false, 'anon olvasta a szerződést'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.templates; assert false, 'anon olvasta a sablont'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.listings; assert false, 'anon olvasta a hirdetést'; exception when insufficient_privilege then null; end;
end $$;
rollback;
