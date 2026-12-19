-- A kivetítő függvénye (wall_data) és a kijelző-szerepkör: a kijelző-fiók csak a megengedett mezőket kapja.
-- Egy tranzakció, a végén VISSZAGÖRDÜL (kitalált adatok). Éles projekten csak jóváhagyással:
--   supabase db query --linked -f supabase/tests/200_wall_data.sql
begin;
insert into auth.users (id, instance_id, aud, role, email) values
 ('00000000-0000-0000-0000-0000000000e5','00000000-0000-0000-0000-000000000000','authenticated','authenticated','w-kijelzo@example.invalid'),
 ('00000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','w-felmero@example.invalid');
update public.profiles set role = 'display', name = 'Kijelző Teszt' where user_id = '00000000-0000-0000-0000-0000000000e5';
update public.profiles set name = 'Teszt Felelős' where user_id = '00000000-0000-0000-0000-0000000000b2';
insert into public.vehicles (id, make, model, plate, vin) values ('00000000-0000-0000-0000-0000000000e1', 'Teszt', 'Egy', 'TST-001', 'WVWZZZ1JZXW000001'),
 ('00000000-0000-0000-0000-0000000000e2', 'Teszt', 'Kettő', 'TST-002', null);
insert into public.contacts (id, kind, name, phone, status, next_step) values ('00000000-0000-0000-0000-0000000000f1', 'seller', 'Teszt Eladó', '+36 30 000 0000', null, null),
 ('00000000-0000-0000-0000-0000000000f2', 'lead', 'Teszt Érdeklődő', '+36 30 000 0001', 'Új', 'Visszahívás'),
 ('00000000-0000-0000-0000-0000000000f3', 'lead', 'Elveszett Teszt', null, 'Elveszett', 'Visszahívás');
insert into public.projects (id, vehicle_id, owner_id, seller_id, stage, status, list_price, next_step, consignment_start) values
 ('00000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000f1', 'sales', 'active', 1000000, 'Hirdetés', current_date),
 ('00000000-0000-0000-0000-000000000012', '00000000-0000-0000-0000-0000000000e2', null, null, 'closed', 'closed', null, null, null);
insert into public.project_finance (project_id) values ('00000000-0000-0000-0000-000000000011');
insert into public.calendar_events (kind, at, project_id, title) values ('viewing', now(), '00000000-0000-0000-0000-000000000011', 'Teszt megtekintés'),
 ('other', now() + interval '30 days', null, 'Távoli');

do $t$
declare
  d jsonb; bad text[] := '{}'; k text;
  pk text[] := array['id','stage','status','created_at','owner_id','consignment_start','consignment_until','list_price','next_step','vehicle'];
  vk text[] := array['make','model','plate'];
  ek text[] := array['id','project_id','kind','title','at'];
  top text[] := array['at','projects','owners','stage_at','events','leads'];
  exp_p int; exp_e int; exp_l int; el jsonb;
begin
  -- várt értékek a valódi sorokból (a teszt élő adat mellett is fut): a számlálás tábla-tulajdonosként, ugyanazzal a szűrővel
  select count(*) into exp_p from public.projects where not deleted and status = 'active' and stage <> 'closed';
  select count(*) into exp_e from public.calendar_events where not deleted and at >= now() - interval '1 day' and at < now() + interval '3 days';
  select count(*) into exp_l from public.contacts where kind = 'lead' and not deleted and coalesce(status, '') <> 'Elveszett' and coalesce(next_step, '') <> '';
  set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e5","role":"authenticated"}', true);
  d := public.wall_data();
  for k in select jsonb_object_keys(d) loop if k <> all(top) then bad := bad || ('felesleges kulcs: ' || k); end if; end loop;
  if jsonb_array_length(d->'projects') <> exp_p then bad := bad || format('aktív projekt: elvárt %s, kapott %s', exp_p, jsonb_array_length(d->'projects')); end if;
  if not exists (select 1 from jsonb_array_elements(d->'projects') x where x->>'id' = '00000000-0000-0000-0000-000000000011') then bad := bad || 'az aktív teszt-projekt hiányzik'; end if;
  if exists (select 1 from jsonb_array_elements(d->'projects') x where x->>'id' = '00000000-0000-0000-0000-000000000012') then bad := bad || 'a lezárt projekt bekerült'; end if;
  for el in select * from jsonb_array_elements(d->'projects') loop
    for k in select jsonb_object_keys(el) loop if k <> all(pk) then bad := bad || ('projekt-mező: ' || k); end if; end loop;
    for k in select jsonb_object_keys(el->'vehicle') loop if k <> all(vk) then bad := bad || ('jármű-mező: ' || k); end if; end loop;
  end loop;
  if jsonb_array_length(d->'events') <> exp_e then bad := bad || format('esemény: elvárt %s, kapott %s', exp_e, jsonb_array_length(d->'events')); end if;
  if exists (select 1 from jsonb_array_elements(d->'events') x where x->>'title' = 'Távoli') then bad := bad || 'a távoli esemény bekerült'; end if;
  for el in select * from jsonb_array_elements(d->'events') loop
    for k in select jsonb_object_keys(el) loop if k <> all(ek) then bad := bad || ('esemény-mező: ' || k); end if; end loop;
  end loop;
  if (d->>'leads')::int <> exp_l then bad := bad || format('érdeklődő: elvárt %s, kapott %s', exp_l, d->>'leads'); end if;
  if d->'owners'->>'00000000-0000-0000-0000-0000000000b2' is distinct from 'Teszt Felelős' then bad := bad || ('a teszt-felelős hiányzik: ' || (d->'owners')::text); end if;
  if d::text ~* '(WVWZZZ|Teszt Eladó|\+36|TESZT-123)' then bad := bad || 'személyes adat került a válaszba'; end if;
  -- közvetlen olvasás a kijelző-fióknak sehol
  if exists (select 1 from public.projects) then bad := bad || 'a kijelző közvetlenül olvassa a projects-et'; end if;
  if exists (select 1 from public.contacts) then bad := bad || 'a kijelző közvetlenül olvassa a contacts-ot'; end if;
  if exists (select 1 from public.calendar_events) then bad := bad || 'a kijelző közvetlenül olvassa a calendar_events-et'; end if;
  if exists (select 1 from public.settings) then bad := bad || 'a kijelző olvassa a settings-et'; end if;
  if (select count(*) from public.profiles) <> 1 then bad := bad || 'a kijelző nem csak a saját profilját látja'; end if;
  -- felmérő nem hívhatja
  reset role; set local role authenticated;
  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', true);
  begin perform public.wall_data(); bad := bad || 'a felmérő hívhatja a wall_data()-t'; exception when insufficient_privilege then null; end;
  reset role;
  if array_length(bad, 1) > 0 then raise exception E'KIJELZŐ-TESZT: % eltérés\n- %', array_length(bad, 1), array_to_string(bad, E'\n- '); end if;
  raise notice 'wall_data / kijelző-szerepkör: rendben.';
end
$t$;
rollback;
