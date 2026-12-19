-- Kijelző-szerepkör (`display`): a kivetítő (#/wall) saját, csak olvasó fiókja.
-- Miért: a kivetítő egész nap nyitva marad (nincs inaktivitási kilépés), ezért ne egy valódi admin / sales fiók lógjon a falon.
-- A kijelző-fiók SEMMILYEN táblát nem olvas közvetlenül: egyetlen függvényt hívhat (`wall_data()`), ami csak a kivetítő által
-- megjelenített, személyes adatot nem tartalmazó mezőket adja vissza. Így a kijelző-fiók kikerülése (pl. a falon hagyott böngésző)
-- sem nyit meg ügyfél-, okmány-, pénzügyi vagy szerződéses adatot.
-- Visszaállás: lásd a fájl végén.

-- 1) új szerepkör
alter table public.profiles drop constraint profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('admin', 'sales', 'inspector', 'display'));

-- 2) a három „minden bejelentkezett olvashat” szabály kizárja a kijelzőt
--    (profiles: a kijelző csak a saját sorát látja; settings, VIN-gyorsítótár: nem látja)
drop policy "Bejelentkezett olvashat" on public.profiles;
create policy "profiles olvasás" on public.profiles
  for select to authenticated using (user_id = auth.uid() or coalesce(public.auth_role(), '') <> 'display');

drop policy "beállítás olvasás" on public.settings;
create policy "beállítás olvasás" on public.settings
  for select to authenticated using (coalesce(public.auth_role(), '') in ('admin', 'sales', 'inspector'));

drop policy "VIN gyorsítótár olvasás" on public.vin_lookups;
create policy "VIN gyorsítótár olvasás" on public.vin_lookups
  for select to authenticated using (coalesce(public.auth_role(), '') in ('admin', 'sales', 'inspector'));

-- 3) a kivetítő adata: minimális mezők, személyes adat nélkül
--    Nincs benne: eladó / vevő, telefon, e-mail, okmány, alvázszám, költség, ár (a listaár a kivetítőn ma is látszik), megjegyzések, szerződés.
create function public.wall_data() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare res jsonb;
begin
  if coalesce(public.auth_role(), '') not in ('admin', 'sales', 'display') then
    raise exception 'Nincs jogosultság' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'at', now(),
    'projects', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'stage', p.stage, 'status', p.status, 'created_at', p.created_at, 'owner_id', p.owner_id,
        'consignment_start', p.consignment_start, 'consignment_until', p.consignment_until,
        'list_price', p.list_price, 'next_step', p.next_step,
        'vehicle', jsonb_build_object('make', v.make, 'model', v.model, 'plate', v.plate)))
      from public.projects p left join public.vehicles v on v.id = p.vehicle_id
      where not p.deleted and p.status = 'active' and p.stage <> 'closed'), '[]'::jsonb),
    'owners', coalesce((
      select jsonb_object_agg(pr.user_id, pr.name)
      from public.profiles pr
      where pr.user_id in (select owner_id from public.projects where not deleted and status = 'active' and stage <> 'closed' and owner_id is not null)), '{}'::jsonb),
    'stage_at', coalesce((
      select jsonb_object_agg(e.project_id, e.at)
      from (select project_id, max(at) as at from public.project_events where type = 'stage' group by project_id) e
      join public.projects p on p.id = e.project_id
      where not p.deleted and p.status = 'active' and p.stage <> 'closed'), '{}'::jsonb),
    'events', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'project_id', c.project_id, 'kind', c.kind, 'title', c.title, 'at', c.at) order by c.at)
      from public.calendar_events c
      where not c.deleted and c.at >= now() - interval '1 day' and c.at < now() + interval '3 days'), '[]'::jsonb),
    'leads', (select count(*) from public.contacts where kind = 'lead' and not deleted and coalesce(status, '') <> 'Elveszett' and coalesce(next_step, '') <> '')
  ) into res;
  return res;
end $$;
revoke all on function public.wall_data() from public, anon;
grant execute on function public.wall_data() to authenticated;

-- Visszaállás (ha kell): a kijelző-fiókokat előbb adminnak / felmérőnek állítani, majd
--   drop function public.wall_data();
--   alter table public.profiles drop constraint profiles_role_check;
--   alter table public.profiles add constraint profiles_role_check check (role in ('admin', 'sales', 'inspector'));
--   és a három szabály visszaállítása az eredeti (`using (true)` / `<> ''`) alakra.
