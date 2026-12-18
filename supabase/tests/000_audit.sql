-- Jogosultsági AUDIT (csak olvas: a katalógust nézi, adatot nem ír, semmit nem módosít). Ez az éles projekten is futtatható:
--   supabase db query --linked -f supabase/tests/000_audit.sql
-- Bukáskor kivételt dob az összes hibával; a NOTICE-ok tájékoztatók (nem buknak).
-- Minden új migráció után futtasd. A szabályok és az indok: docs/TODO.md „Biztonsági terv”, 2. Jogosultság és adatbázis.
do $audit$
declare
  bad text[] := '{}'; r record; n int;
begin
  -- 1) a public séma minden táblájánál be van kapcsolva az RLS
  for r in select c.relname from pg_class c join pg_namespace s on s.oid = c.relnamespace
           where s.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity loop
    bad := bad || format('RLS KI: public.%s', r.relname);
  end loop;

  -- 2) minden táblának van szabálya (RLS szabály nélkül senki nem fér hozzá: valószínűleg hiba) – kivéve, ha szándékosan nincs táblajog sem (pl. contact_documents)
  for r in select c.relname from pg_class c join pg_namespace s on s.oid = c.relnamespace
           where s.nspname = 'public' and c.relkind in ('r', 'p') and c.relrowsecurity
             and not exists (select 1 from pg_policy p where p.polrelid = c.oid)
             and has_table_privilege('authenticated', c.oid, 'select,insert,update,delete') loop
    bad := bad || format('nincs szabály: public.%s', r.relname);
  end loop;

  -- 3) egyetlen szabály sem vonatkozik az `anon`-ra vagy a PUBLIC-ra (a public sémában és a storage.objects fotószabályainál)
  for r in select c.relname, p.polname from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace s on s.oid = c.relnamespace
           where (s.nspname = 'public' or (s.nspname = 'storage' and c.relname = 'objects' and coalesce(pg_get_expr(p.polqual, p.polrelid), '') || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '') like '%photos%'))
             and (0 = any (p.polroles) or exists (select 1 from pg_roles ro where ro.oid = any (p.polroles) and ro.rolname = 'anon')) loop
    bad := bad || format('anon/PUBLIC szabály: %s „%s”', r.relname, r.polname);
  end loop;

  -- 4) a security definer függvényeknek fix search_path-juk van (különben a hívó sémája eltéríthet)
  for r in select p.proname from pg_proc p join pg_namespace s on s.oid = p.pronamespace
           where s.nspname = 'public' and p.prosecdef
             and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
             and not coalesce(exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%'), false) loop
    bad := bad || format('security definer search_path nélkül: public.%s()', r.proname);
  end loop;

  -- 5) a public függvényeket az `anon` nem hívhatja (a Supabase alapból adja; a „revoke from public” ezt nem veszi el)
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_namespace s on s.oid = p.pronamespace
           where s.nspname = 'public' and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
             and has_function_privilege('anon', p.oid, 'execute') loop
    bad := bad || format('anon hívhatja: %s', r.sig);
  end loop;

  -- 6) a nézetek (view) a hívó jogával fussanak (különben megkerülik az RLS-t)
  for r in select c.relname from pg_class c join pg_namespace s on s.oid = c.relnamespace
           where s.nspname = 'public' and c.relkind in ('v', 'm')
             and not coalesce('security_invoker=true' = any (c.reloptions), false) loop
    bad := bad || format('nézet security_invoker nélkül: public.%s', r.relname);
  end loop;

  -- 7) a fotó-tároló privát, méret- és típuskorláttal
  select count(*) into n from storage.buckets b where b.id = 'photos' and b.public = false and b.file_size_limit is not null and b.file_size_limit <= 5 * 1024 * 1024 and b.allowed_mime_types = array['image/jpeg'];
  if n <> 1 then bad := bad || 'photos bucket: nem privát, vagy nincs ≤5 MB / image/jpeg korlát'; end if;

  -- 8) senki nem hozhat létre objektumot a public sémában kliensből
  if has_schema_privilege('anon', 'public', 'create') or has_schema_privilege('authenticated', 'public', 'create') then bad := bad || 'a public sémában az anon/authenticated létrehozhat objektumot'; end if;

  -- 9) nincs Realtime-közzététel a public táblákról (az app nem használja; a szerepkör-szűrést nem az RLS-en át kapnánk)
  select count(*) into n from pg_publication_tables where schemaname = 'public';
  if n > 0 then bad := bad || format('Realtime publikáció: %s public tábla', n); end if;

  -- 10) az okmányadat és a napló közvetlenül nem olvasható/írható kliensből (csak a naplózó függvényeken át)
  if has_table_privilege('authenticated', 'public.contact_documents', 'select,insert,update,delete')
     or has_table_privilege('anon', 'public.contact_documents', 'select,insert,update,delete') then bad := bad || 'contact_documents: közvetlen tábla-jog van'; end if;
  if has_table_privilege('authenticated', 'public.access_log', 'insert,update,delete') or has_table_privilege('anon', 'public.access_log', 'select,insert,update,delete') then bad := bad || 'access_log: írható vagy anon-olvasható'; end if;

  -- tájékoztató (nem bukik): táblák, amelyeken az anon-nak még van táblajoga (védelmi réteg: a szabályok úgyis kizárják, de jobb, ha nincs)
  for r in select c.relname from pg_class c join pg_namespace s on s.oid = c.relnamespace
           where s.nspname = 'public' and c.relkind in ('r', 'p') and has_table_privilege('anon', c.oid, 'select,insert,update,delete') loop
    raise notice 'TÁJÉKOZTATÓ: az anon-nak van táblajoga: public.%  (javasolt: revoke all on public.% from anon)', r.relname, r.relname;
  end loop;

  if array_length(bad, 1) > 0 then raise exception E'JOGOSULTSÁGI AUDIT: % hiba\n- %', array_length(bad, 1), array_to_string(bad, E'\n- '); end if;
  raise notice 'Jogosultsági audit: rendben.';
end
$audit$;
