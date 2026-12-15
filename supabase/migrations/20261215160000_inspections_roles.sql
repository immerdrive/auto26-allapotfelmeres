-- VehicleBuddy F3, 6. lépés: a felmérések és fotók szabályainak szerepkörösítése (docs/SEMA.md)
-- Eddig minden bejelentkezett felhasználó mindent olvashatott és írhatott. Mostantól:
--   admin     olvas, ír
--   inspector olvas, ír (a felmérők közös állományon dolgoznak, a pilot működése nem változik)
--   sales     csak olvas
--   profil nélküli bejelentkezett felhasználó: semmi
-- ELŐFELTÉTEL: mindenkinek van profilja (az 1. migráció ezt a meglévőknek létrehozta, az újaknak trigger adja),
-- és legalább egy admin ki van jelölve. A felmérő-szinkron (sync.js) ugyanúgy működik.
-- Valódi törlés továbbra sincs (puha törlés: deleted = true, ez módosítás).

drop policy "Bejelentkezett felhasználó olvashat" on public.inspections;
drop policy "Bejelentkezett felhasználó létrehozhat" on public.inspections;
drop policy "Bejelentkezett felhasználó módosíthat" on public.inspections;

create policy "felmérés olvasás: profillal" on public.inspections
  for select to authenticated using (coalesce(public.auth_role(), '') in ('admin', 'sales', 'inspector'));
create policy "felmérés létrehozás: admin, felmérő" on public.inspections
  for insert to authenticated with check (coalesce(public.auth_role(), '') in ('admin', 'inspector'));
create policy "felmérés módosítás: admin, felmérő" on public.inspections
  for update to authenticated using (coalesce(public.auth_role(), '') in ('admin', 'inspector'))
  with check (coalesce(public.auth_role(), '') in ('admin', 'inspector'));

-- fotók (privát bucket): olvasás profillal, feltöltés admin / felmérő
drop policy "Fotók olvasása bejelentkezve" on storage.objects;
drop policy "Fotók feltöltése bejelentkezve" on storage.objects;
create policy "Fotók olvasása: profillal" on storage.objects
  for select to authenticated using (bucket_id = 'photos' and coalesce(public.auth_role(), '') in ('admin', 'sales', 'inspector'));
create policy "Fotók feltöltése: admin, felmérő" on storage.objects
  for insert to authenticated with check (bucket_id = 'photos' and coalesce(public.auth_role(), '') in ('admin', 'inspector'));

-- rendrakás: a trigger-függvényeket kliensből senki nem hívhatja (az anon alapból futtathatta őket)
revoke execute on function public.handle_new_user(), public.inspections_touch(), public.profiles_touch(), public.touch_row()
  from anon, authenticated, public;
