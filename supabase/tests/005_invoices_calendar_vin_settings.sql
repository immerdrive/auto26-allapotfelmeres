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
insert into public.vehicles (id, vin) values ('11111111-1111-1111-1111-111111111111','TESTVAN0000000001');
insert into public.projects (id, vehicle_id, owner_id) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-0000000000b2');
insert into public.invoices (project_id, external_id, amount) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','B-1',300000);
insert into public.calendar_events (project_id, kind, at) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','handover', now());
insert into public.calendar_events (kind, at) values ('other', now());
update public.settings set value = 'true'::jsonb where key = 'feature.cloud_ocr';
do $$ begin
  assert (select value from public.settings where key = 'feature.cloud_ocr') = 'true'::jsonb, 'admin írhat beállítást';
  begin insert into public.invoices (project_id, external_id) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','B-1'); assert false, 'duplikált külső számla-azonosító át ment'; exception when unique_violation then null; end;
  begin insert into public.vin_lookups (vin, provider) values ('TESTVIN', 'x'); assert false, 'rossz VIN át ment'; exception when check_violation then null; end;
end $$;
reset role; update public.settings set value = 'false'::jsonb where key = 'feature.cloud_ocr';
set local role authenticated;

-- értékesítő: naptárat ír és lát; számlát nem; beállítást olvas, nem ír
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}',true);
do $$ declare n int; begin
  assert (select count(*) from public.calendar_events) = 2, 'sales látja a naptárat';
  assert (select count(*) from public.invoices) = 0, 'sales nem látja a számlát';
  assert (select count(*) from public.settings where key = 'feature.cloud_ocr') = 1, 'sales olvas beállítást';
  update public.settings set value = 'true'::jsonb; get diagnostics n = row_count; assert n = 0, 'sales nem írhat beállítást';
  begin insert into public.vin_lookups (vin, provider) values ('TESTVAN0000000001', 'x'); assert false, 'kliens írt VIN-gyorsítótárat'; exception when insufficient_privilege then null; end;
end $$;

-- saját projekt felmérője: csak a saját projektje naptárát látja; számlát nem; a felhős OCR kapcsoló KI
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}',true);
do $$ begin
  assert (select count(*) from public.calendar_events) = 1, 'felmérő a saját projekt eseményét látja';
  assert (select count(*) from public.invoices) = 0, 'felmérő nem látja a számlát';
  assert (select value from public.settings where key = 'feature.cloud_ocr') = 'false'::jsonb, 'a felhős OCR alapból ki van kapcsolva';
end $$;

-- idegen felmérő: nem lát naptárat
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000b3","role":"authenticated"}',true);
do $$ begin assert (select count(*) from public.calendar_events) = 0, 'idegen felmérő nem lát eseményt'; end $$;

-- névtelen: semmihez nincs joga
reset role; set local role anon; select set_config('request.jwt.claims','{"role":"anon"}',true);
do $$ begin
  begin perform 1 from public.invoices; assert false, 'anon számla'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.calendar_events; assert false, 'anon naptár'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.vin_lookups; assert false, 'anon vin'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.settings; assert false, 'anon beállítás'; exception when insufficient_privilege then null; end;
end $$;
rollback;
