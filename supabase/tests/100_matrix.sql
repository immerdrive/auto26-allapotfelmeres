-- Jogosultsági MÁTRIX: minden táblára és függvényre, 6 „szerepben” (anon, profil nélküli, felmérő, értékesítő, admin, kijelző).
-- Egyetlen tranzakcióban fut és a végén VISSZAGÖRDÜL (kitalált felhasználók és adatok, semmi nem marad). Az esetek egyenként
-- részleges visszagörgetéssel futnak, így egymást nem zavarják. Bukáskor kivételt dob az ÖSSZES eltéréssel.
--   Éles projekten csak jóváhagyással: supabase db query --linked -f supabase/tests/100_matrix.sql  (ideális: staging projekt)
-- Elvárás-kódok szerepenként, sorrend: anon, profil nélküli, felmérő, értékesítő, admin, kijelző (display)
--   +  a művelet hatott / sort adott      N  nincs hatása (megtiltva VAGY 0 sor)      D  kizárólag megtiltva (42501)
begin;

-- ---------- kitalált felhasználók ----------
insert into auth.users (id, instance_id, aud, role, email) values
 ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000000','authenticated','authenticated','m-admin@example.invalid'),
 ('00000000-0000-0000-0000-0000000000c3','00000000-0000-0000-0000-000000000000','authenticated','authenticated','m-sales@example.invalid'),
 ('00000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-000000000000','authenticated','authenticated','m-felmero@example.invalid'),
 ('00000000-0000-0000-0000-0000000000d4','00000000-0000-0000-0000-000000000000','authenticated','authenticated','m-profilnelkuli@example.invalid'),
 ('00000000-0000-0000-0000-0000000000e5','00000000-0000-0000-0000-000000000000','authenticated','authenticated','m-kijelzo@example.invalid');
update public.profiles set role = 'admin' where user_id = '00000000-0000-0000-0000-0000000000a1';
update public.profiles set role = 'display' where user_id = '00000000-0000-0000-0000-0000000000e5';
update public.profiles set role = 'sales' where user_id = '00000000-0000-0000-0000-0000000000c3';
delete from public.profiles where user_id = '00000000-0000-0000-0000-0000000000d4';   -- profil nélküli felhasználó

-- ---------- kitalált adatok: P1 a felmérőé (owner), P2 másé ----------
insert into public.vehicles (id) values ('00000000-0000-0000-0000-0000000000e1'), ('00000000-0000-0000-0000-0000000000e2');
insert into public.contacts (id, kind, name) values ('00000000-0000-0000-0000-0000000000f1', 'seller', 'Teszt Eladó'), ('00000000-0000-0000-0000-0000000000f2', 'lead', 'Teszt Érdeklődő');
insert into public.projects (id, vehicle_id, owner_id, seller_id) values
 ('00000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000f1'),
 ('00000000-0000-0000-0000-000000000012', '00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000a1', null);
insert into public.project_contacts (project_id, contact_id) values ('00000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-0000000000f1');
insert into public.project_finance (project_id) values ('00000000-0000-0000-0000-000000000011');
insert into public.project_events (project_id, by, type, text) values ('00000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-0000000000a1', 'note', 'p1'), ('00000000-0000-0000-0000-000000000012', '00000000-0000-0000-0000-0000000000a1', 'note', 'p2');
insert into public.contact_documents (contact_id, id_number) values ('00000000-0000-0000-0000-0000000000f1', 'TESZT-123');
insert into public.access_log (user_id, table_name, row_id, action) values (null, 'contact_documents', 'x', 'read');
insert into public.costs (project_id, type, amount) values ('00000000-0000-0000-0000-000000000011', 'teszt', 1);
insert into public.templates (kind, name, body) values ('consignment', 'teszt', 'szöveg');
insert into public.contracts (project_id, kind, seller_id) values ('00000000-0000-0000-0000-000000000011', 'consignment', '00000000-0000-0000-0000-0000000000f1');
insert into public.listings (project_id, portal) values ('00000000-0000-0000-0000-000000000011', 'teszt');
insert into public.invoices (project_id) values ('00000000-0000-0000-0000-000000000011');
insert into public.calendar_events (kind, at, project_id) values ('other', now(), '00000000-0000-0000-0000-000000000011');
insert into public.vin_lookups (vin, provider) values ('WVWZZZ1JZXW000001', 'teszt');
insert into public.settings (key, value) values ('teszt.vb', '1'::jsonb);
insert into public.contact_events (contact_id, type) values ('00000000-0000-0000-0000-0000000000f1', 'note');
insert into public.inspections (id, plate, data, updated) values ('vb-teszt-1', 'TST-001', '{}', 1);
insert into storage.objects (bucket_id, name) values ('photos', 'vb-teszt/x.jpg');

do $m$
declare
  roles jsonb := '[
    {"n":"anon",         "pg":"anon",          "claims":{"role":"anon"}},
    {"n":"profil nélkül","pg":"authenticated", "claims":{"sub":"00000000-0000-0000-0000-0000000000d4","role":"authenticated"}},
    {"n":"felmérő",      "pg":"authenticated", "claims":{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}},
    {"n":"értékesítő",   "pg":"authenticated", "claims":{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}},
    {"n":"admin",        "pg":"authenticated", "claims":{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}},
    {"n":"kijelző",      "pg":"authenticated", "claims":{"sub":"00000000-0000-0000-0000-0000000000e5","role":"authenticated"}}]';
  P1 text := '00000000-0000-0000-0000-000000000011'; P2 text := '00000000-0000-0000-0000-000000000012';
  C1 text := '00000000-0000-0000-0000-0000000000f1'; C2 text := '00000000-0000-0000-0000-0000000000f2';
  V1 text := '00000000-0000-0000-0000-0000000000e1'; V2 text := '00000000-0000-0000-0000-0000000000e2';
  B2 text := '00000000-0000-0000-0000-0000000000b2';
  cases text[][] := array[
    -- [név, sql, elvárás: anon,profil nélkül,felmérő,értékesítő,admin]
    -- profiles
    ['profiles olvasás',        'select 1 from public.profiles',                                              'N+++++'],
    ['profiles olvasás (más sora)', format('select 1 from public.profiles where user_id = %L', B2), 'N++++N'],
    ['profiles módosítás',      format('update public.profiles set name = ''x'' where user_id = %L', B2),     'NNNN+N'],
    ['profiles beszúrás',       'insert into public.profiles (user_id, name) values (gen_random_uuid(), ''x'')', 'DDDDDD'],
    ['profiles törlés',         format('delete from public.profiles where user_id = %L', B2),                 'NNNNNN'],
    -- inspections (a felmérő és az admin ír; az értékesítő csak olvas)
    ['felmérés olvasás',        'select 1 from public.inspections',                                           'NN+++N'],
    ['felmérés létrehozás',     'insert into public.inspections (id, plate, data, updated) values (''vb-t2'', ''X'', ''{}'', 1)', 'DD+D+D'],
    ['felmérés módosítás',      'update public.inspections set updated = 9 where id = ''vb-teszt-1''',        'NN+N+N'],
    ['felmérés törlés',         'delete from public.inspections where id = ''vb-teszt-1''',                   'NNNNNN'],
    -- vehicles / projects
    ['jármű olvasás (saját)',   format('select 1 from public.vehicles where id = %L', V1),                    'NN+++N'],
    ['jármű olvasás (másé)',    format('select 1 from public.vehicles where id = %L', V2),                    'NNN++N'],
    ['jármű létrehozás',        'insert into public.vehicles (id) values (gen_random_uuid())',               'DDD++D'],
    ['jármű módosítás',         format('update public.vehicles set make = ''x'' where id = %L', V1),          'NNN++N'],
    ['projekt olvasás (saját)', format('select 1 from public.projects where id = %L', P1),                    'NN+++N'],
    ['projekt olvasás (másé)',  format('select 1 from public.projects where id = %L', P2),                    'NNN++N'],
    ['projekt létrehozás',      format('insert into public.projects (vehicle_id) values (%L)', V1),           'DDD++D'],
    ['projekt módosítás',       format('update public.projects set next_step = ''x'' where id = %L', P1),     'NNN++N'],
    ['projekt visszaadás (új oszlopok)', format('update public.projects set status = ''returned'', stage = ''closed'', closed_at = now(), returned_at = now(), return_by = ''seller'', start_price = 1, consignment_days = 60 where id = %L', P1), 'NNN++N'],
    ['projekt törlés',          format('delete from public.projects where id = %L', P1),                      'NNNNNN'],
    ['pénzügy olvasás',         'select 1 from public.project_finance',                                       'NNNN+N'],
    ['pénzügy írás',            format('insert into public.project_finance (project_id) values (%L)', P2),    'DDDD+D'],
    ['napló olvasás (saját)',   format('select 1 from public.project_events where project_id = %L', P1),      'NN+++N'],
    ['napló olvasás (másé)',    format('select 1 from public.project_events where project_id = %L', P2),      'NNN++N'],
    ['napló írás (saját)',      format('insert into public.project_events (project_id, type) values (%L, ''note'')', P1), 'DD+++D'],
    ['napló írás (másé)',       format('insert into public.project_events (project_id, type) values (%L, ''note'')', P2), 'DDD++D'],
    ['napló módosítás',         'update public.project_events set text = ''x''',                              'NNNNNN'],
    ['napló törlés',            'delete from public.project_events',                                          'NNNNNN'],
    -- contacts
    ['ügyfél olvasás (kapcsolt)', format('select 1 from public.contacts where id = %L', C1),                  'NN+++N'],
    ['ügyfél olvasás (nem kapcsolt)', format('select 1 from public.contacts where id = %L', C2),              'NNN++N'],
    ['ügyfél létrehozás',       'insert into public.contacts (kind, name) values (''lead'', ''x'')',          'DDD++D'],
    ['ügyfél módosítás',        format('update public.contacts set name = ''y'' where id = %L', C1),          'NNN++N'],
    ['projekt-ügyfél olvasás',  'select 1 from public.project_contacts',                                      'NNN++N'],
    ['projekt-ügyfél írás',     format('insert into public.project_contacts (project_id, contact_id) values (%L, %L)', P2, C1), 'DDD++D'],
    ['okmány közvetlen olvasás','select 1 from public.contact_documents',                                     'DDDDDD'],
    ['okmány közvetlen írás',   format('update public.contact_documents set id_number = ''x'' where contact_id = %L', C1), 'DDDDDD'],
    ['hozzáférési napló olvasás','select 1 from public.access_log',                                           'NNNN+N'],
    ['hozzáférési napló írás',  'insert into public.access_log (table_name, row_id, action) values (''x'', ''x'', ''read'')', 'DDDDDD'],
    ['hozzáférési napló törlés','delete from public.access_log',                                              'DDDDDD'],
    ['kapcsolattörténet olvasás','select 1 from public.contact_events',                                       'NNN++N'],
    ['kapcsolattörténet írás',  format('insert into public.contact_events (contact_id, type) values (%L, ''note'')', C1), 'DDD++D'],
    ['kapcsolattörténet módosítás','update public.contact_events set text = ''x''',                           'NNNNNN'],
    -- pénz, szerződés, számla (admin / értékesítő)
    ['költség olvasás',         'select 1 from public.costs',                                                 'NNNN+N'],
    ['költség írás',            format('insert into public.costs (project_id, type, amount) values (%L, ''x'', 1)', P1), 'DDDD+D'],
    ['költség módosítás',       'update public.costs set amount = 2',                                         'NNNN+N'],
    ['sablon olvasás',          'select 1 from public.templates',                                             'NNN++N'],
    ['sablon írás',             'insert into public.templates (kind, name, body) values (''sale'', ''x'', ''y'')', 'DDDD+D'],
    ['sablon módosítás',        'update public.templates set name = ''z''',                                   'NNNN+N'],
    ['szerződés olvasás',       'select 1 from public.contracts',                                             'NNN++N'],
    ['szerződés létrehozás',    format('insert into public.contracts (project_id, kind, seller_id) values (%L, ''consignment'', %L)', P1, C1), 'DDD++D'],
    ['szerződés módosítás',     'update public.contracts set fields = ''{"a":1}''::jsonb',                    'NNN++N'],
    ['szerződés törlés',        'delete from public.contracts',                                               'NNNNNN'],
    ['hirdetés olvasás',        'select 1 from public.listings',                                              'NNN++N'],
    ['hirdetés írás',           format('insert into public.listings (project_id, portal) values (%L, ''x'')', P1), 'DDD++D'],
    ['számla olvasás',          'select 1 from public.invoices',                                              'NNNN+N'],
    ['számla írás',             format('insert into public.invoices (project_id) values (%L)', P1),          'DDDD+D'],
    ['naptár olvasás (saját projekt)', 'select 1 from public.calendar_events',                                'NN+++N'],
    ['naptár írás',             format('insert into public.calendar_events (kind, at, project_id) values (''other'', now(), %L)', P1), 'DDD++D'],
    ['naptár módosítás (törlés = puha)', 'update public.calendar_events set deleted = true',                 'NNN++N'],
    ['VIN-gyorsítótár olvasás', 'select 1 from public.vin_lookups',                                           'NN+++N'],
    ['VIN-gyorsítótár írás',    'insert into public.vin_lookups (vin, provider) values (''WVWZZZ1JZXW000002'', ''x'')', 'DDDDDD'],
    ['beállítás olvasás',       'select 1 from public.settings',                                              'NN+++N'],
    ['beállítás írás',          'insert into public.settings (key, value) values (''teszt.vb2'', ''2''::jsonb)', 'DDDD+D'],
    ['beállítás módosítás',     'update public.settings set value = ''3''::jsonb where key = ''teszt.vb''',   'NNNN+N'],
    -- fotók (storage)
    ['fotó olvasás',            'select 1 from storage.objects where bucket_id = ''photos''',                 'NN+++N'],
    ['fotó feltöltés',          'insert into storage.objects (bucket_id, name) values (''photos'', ''vb-teszt/y.jpg'')', 'DD+D+D'],
    -- függvények (a naplózó hozzáférés, a belső segédek)
    ['okmány megnyitása',       format('select public.open_contact_documents(%L)', C1),                      'DDD++D'],
    ['okmány mentése',          format('select public.save_contact_documents(%L, ''{"id_number":"x"}''::jsonb)', C1), 'DDD++D'],
    ['okmány-törlő (purge)',    'select public.purge_contact_documents(90)',                                  'DDDDDD'],
    ['auth_role()',             'select public.auth_role()',                                                  'D+++++'],
    ['can_see_project()',       format('select public.can_see_project(%L)', P1),                              'D+++++'],
    ['can_see_contact()',       format('select public.can_see_contact(%L)', C1),                              'D+++++'],
    ['wall_data() (kivetítő)',   'select public.wall_data()',                                                  'DDD+++'],
    ['trigger-függvény hívása', 'select public.touch_row()',                                                  'DDDDDD'],
    ['handle_new_user hívása',  'select public.handle_new_user()',                                            'DDDDDD']
  ];
  ci int; ri int; role jsonb; c text[]; exp char; got char; n int; bad text[] := '{}'; names text[] := array['anon','profil nélkül','felmérő','értékesítő','admin','kijelző'];
begin
  for ri in 0..5 loop
    role := roles -> ri;
    execute 'reset role';
    execute format('set local role %I', role ->> 'pg');
    perform set_config('request.jwt.claims', (role -> 'claims')::text, true);
    for ci in 1..array_length(cases, 1) loop
      c := array[cases[ci][1], cases[ci][2], cases[ci][3]];
      exp := substr(c[3], ri + 1, 1);
      got := '?';
      begin
        execute c[2];
        get diagnostics n = row_count;
        got := case when n > 0 then '+' else 'N' end;
        raise exception 'vb_rollback' using errcode = 'P0001';
      exception when others then
        if sqlerrm <> 'vb_rollback' then
          got := case when sqlstate = '42501' then 'D' else 'E' end;
          if got = 'E' then got := 'E(' || sqlstate || ': ' || left(sqlerrm, 80) || ')'; end if;
        end if;
      end;
      -- az elvárások: + pontosan; N = D vagy 0 sor; D = csak megtiltva
      if not (got = exp or (exp = 'N' and got = 'D')) then
        bad := bad || format('%s / %s: elvárt %s, kapott %s', names[ri + 1], c[1], exp, got);
      end if;
    end loop;
  end loop;
  execute 'reset role';
  if array_length(bad, 1) > 0 then raise exception E'JOGOSULTSÁGI MÁTRIX: % eltérés\n- %', array_length(bad, 1), array_to_string(bad, E'\n- '); end if;
  raise notice 'Jogosultsági mátrix: % eset x 6 szerep, rendben.', array_length(cases, 1);
end
$m$;
rollback;
