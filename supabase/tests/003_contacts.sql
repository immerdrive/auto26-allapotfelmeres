-- Ellenőrzés az `auto26-dev` projekten (NEM éleshez). Minden visszagördül. Kitalált adatok.
begin;
insert into auth.users (id, instance_id, aud, role, email) values
 ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','a@example.invalid'),
 ('00000000-0000-0000-0000-0000000000c3','00000000-0000-0000-0000-000000000000','authenticated','authenticated','s@example.invalid'),
 ('00000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','i1@example.invalid'),
 ('00000000-0000-0000-0000-0000000000b3','00000000-0000-0000-0000-000000000000','authenticated','authenticated','i2@example.invalid');
update public.profiles set role='admin' where user_id='00000000-0000-0000-0000-0000000000a1';
update public.profiles set role='sales' where user_id='00000000-0000-0000-0000-0000000000c3';

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}',true);
insert into public.vehicles (id, vin, plate) values ('11111111-1111-1111-1111-111111111111','TESTVAN0000000001','TST-001');
insert into public.contacts (id, kind, name) values
 ('c1c1c1c1-0000-0000-0000-000000000001','seller','Teszt Eladó'), ('c2c2c2c2-0000-0000-0000-000000000002','seller','Idegen Eladó');
insert into public.projects (id, vehicle_id, owner_id, seller_id) values
 ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-0000000000b2','c1c1c1c1-0000-0000-0000-000000000001');

-- admin: ment és olvas a függvényeken át, a napló rögzít
select public.save_contact_documents('c1c1c1c1-0000-0000-0000-000000000001', '{"birth_name":"Teszt Elek","id_number":"000000AA","birth_date":"1980-01-02"}');
select public.save_contact_documents('c1c1c1c1-0000-0000-0000-000000000001', '{"address":"Teszt utca 1."}');   -- részleges frissítés
do $$ declare r public.contact_documents; begin
  r := public.open_contact_documents('c1c1c1c1-0000-0000-0000-000000000001');
  assert r.birth_name = 'Teszt Elek' and r.address = 'Teszt utca 1.' and r.id_number = '000000AA', 'részleges frissítés megtartja a régi mezőket';
  assert (select count(*) from public.access_log where action = 'read') = 1, 'olvasás naplózva';
  assert (select count(*) from public.access_log where action = 'write') = 2, 'írás naplózva';
  begin perform 1 from public.contact_documents; assert false, 'közvetlen olvasás engedett'; exception when insufficient_privilege then null; end;
end $$;

-- értékesítő: olvashat a függvénnyel, a naplót nem látja
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}',true);
do $$ declare r public.contact_documents; begin
  r := public.open_contact_documents('c1c1c1c1-0000-0000-0000-000000000001');
  assert r.birth_name = 'Teszt Elek', 'sales olvashat';
  assert (select count(*) from public.access_log) = 0, 'sales nem látja a naplót';
  assert (select count(*) from public.contacts) = 2, 'sales minden ügyfelet lát';
end $$;

-- felmérő (felelős): csak a saját projektje eladóját látja, okmányadatot nem
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}',true);
do $$ begin
  assert (select count(*) from public.contacts) = 1, 'felmérő csak a saját eladóját látja';
  begin perform public.open_contact_documents('c1c1c1c1-0000-0000-0000-000000000001'); assert false, 'felmérő olvasott okmányadatot'; exception when insufficient_privilege then null; end;
  begin perform public.save_contact_documents('c1c1c1c1-0000-0000-0000-000000000001', '{"address":"x"}'); assert false, 'felmérő írt okmányadatot'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.access_log; assert false, 'felmérő olvasta a naplót'; exception when insufficient_privilege then null; end;
end $$;

-- idegen felmérő: semmit nem lát
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000b3","role":"authenticated"}',true);
do $$ begin assert (select count(*) from public.contacts) = 0, 'idegen felmérő nem lát ügyfelet'; end $$;

-- névtelen (anon) hívó: nem futtathat semmit
reset role; set local role anon; select set_config('request.jwt.claims','{"role":"anon"}',true);
do $$ begin
  begin perform public.open_contact_documents('c1c1c1c1-0000-0000-0000-000000000001'); assert false, 'anon olvasott okmányadatot'; exception when insufficient_privilege then null; end;
  begin perform public.save_contact_documents('c1c1c1c1-0000-0000-0000-000000000001', '{"address":"x"}'); assert false, 'anon írt okmányadatot'; exception when insufficient_privilege then null; end;
end $$;

-- megőrzés (tulajdonosként; a cron is így fut)
reset role;
do $$ begin
  update public.projects set status = 'closed', closed_at = now() - interval '10 days' where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  assert public.purge_contact_documents(90) = 0, 'friss lezárás nem törlődik';
  update public.projects set closed_at = now() - interval '100 days' where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  assert public.purge_contact_documents(90) = 1, '90 napnál régebbi lezárás törlődik';
  assert (select count(*) from public.contact_documents) = 0, 'okmányadat törölve';
  assert (select count(*) from public.contacts where id = 'c1c1c1c1-0000-0000-0000-000000000001') = 1, 'az ügyfél megmarad';
  assert (select count(*) from public.access_log where action = 'purge') = 1, 'törlés naplózva';
  begin perform set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}',true); set local role authenticated; perform public.purge_contact_documents(0); assert false, 'kliens hívhatja a törlést'; exception when insufficient_privilege then null; end;
end $$;
rollback;
